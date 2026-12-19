import { parseCookie } from 'cookie';

import type {
  GraphQLRequestArtifact,
  MockServerConfig,
  MockServerEngine,
  RestRequestArtifact,
  WsArtifacts
} from '@/utils/types';

import {
  createGraphQLData,
  createGraphQLHandler,
  graphQLError,
  prepareGraphQLRequestArtifacts
} from '@/core/graphql';
import {
  calculateMatchWeight,
  getBaseUrl,
  isPlainObject,
  normalizeUrl,
  parseQueries,
  parseRequestBody
} from '@/utils/helpers';

import { applyCorsHeaders, resolveCors } from '../../core/cors';
import { cacheJsonResponse } from '../../core/http/cache';
import { createRestHandler } from '../../core/rest/createRestHandler/createRestHandler';
import { createRestData, createStaticHandler } from '../../core/rest/createRestHandler/helpers';
import { prepareRestRequestArtifacts } from '../../core/rest/createRestRoute/helpers';
import { createWsHandler } from '../../core/ws/createWsHandler/createWsHandler';

export const createMockServer = (mockServerConfig: MockServerConfig): MockServerEngine => {
  const { settings, components } = mockServerConfig;
  const artifacts: {
    rest: RestRequestArtifact[];
    graphql: GraphQLRequestArtifact[];
    ws: WsArtifacts;
  } = {
    rest: [],
    graphql: [],
    ws: { connection: [], message: [], close: [], error: [], subscriptions: [] }
  };

  for (const component of components) {
    const baseUrl = getBaseUrl(settings.baseUrl, component.baseUrl);

    for (const config of component.configs) {
      const shared = {
        baseUrl,
        componentInterceptors: component.interceptors,
        weight: calculateMatchWeight(config.match)
      };

      if (config.kind === 'rest') {
        artifacts.rest.push({
          ...shared,
          ...config,
          data: createRestData(config.data, config.settings?.status)
        });
        continue;
      }

      if (config.kind === 'graphql') {
        artifacts.graphql.push({ ...shared, ...config, data: createGraphQLData(config) });
        continue;
      }

      if (config.kind === 'graphql-subscription') {
        artifacts.ws.subscriptions.push({ ...shared, ...config });
        continue;
      }

      switch (config.type) {
        case 'connection':
          artifacts.ws.connection.push({ ...shared, ...config });
          break;
        case 'message':
          artifacts.ws.message.push({ ...shared, ...config });
          break;
        case 'close':
          artifacts.ws.close.push({ ...shared, ...config });
          break;
        case 'error':
          artifacts.ws.error.push({ ...shared, ...config });
          break;
      }
    }
  }

  const { subscriptions, ...wsRoutes } = artifacts.ws;
  artifacts.ws.subscriptions = prepareGraphQLRequestArtifacts(subscriptions);
  for (const routes of Object.values(wsRoutes)) {
    routes.sort((first, second) => second.weight - first.weight);
  }

  const { handleConnection, selectProtocol, broadcast } = createWsHandler(
    artifacts.ws,
    settings.interceptors
  );
  const handleStaticRequest = createStaticHandler(settings);
  const matchRest = createRestHandler(
    prepareRestRequestArtifacts(artifacts.rest),
    broadcast,
    settings.interceptors
  );
  const matchGraphQL = createGraphQLHandler(
    prepareGraphQLRequestArtifacts(artifacts.graphql),
    broadcast,
    settings.interceptors
  );
  let requestId = 0;

  const handleRoute: MockServerEngine['handleRequest'] = async (request, options) => {
    const id = ++requestId;
    const timestamp = Date.now();
    const url = new URL(request.url);
    const path = normalizeUrl(url.pathname);
    const handleRest = matchRest(request, path);
    const handleGraphQL = matchGraphQL(request, path);

    const defaultHandler = handleRest ?? handleGraphQL;
    if (!defaultHandler) return new Response(null, { status: 404 });

    const isGet = request.method === 'GET';
    let body: unknown;

    try {
      if (!isGet) body = await parseRequestBody(request);
    } catch (error) {
      // ✅ important: Fetch formData() throws TypeError for malformed multipart or URL-encoded bodies.
      if (error instanceof SyntaxError || error instanceof TypeError) {
        return handleGraphQL
          ? graphQLError(request, 400, 'Invalid request body')
          : new Response(null, { status: 400 });
      }
      throw error;
    }

    const queries = parseQueries(url.search);
    const fields = {
      id,
      timestamp,
      body,
      queries,
      cookies: parseCookie(request.headers.get('cookie') ?? ''),
      headers: Object.fromEntries(request.headers)
    };

    const input = isGet ? queries : body;
    const hasQuery = isPlainObject(input) && 'query' in input;
    if (handleGraphQL && hasQuery) return handleGraphQL(fields);

    return defaultHandler(fields, options);
  };

  return {
    handleConnection,
    selectProtocol,
    async handleRequest(request, options) {
      const cors = await resolveCors(request, settings.cors);
      if (cors?.preflight) return new Response(null, { status: 204, headers: cors.headers });

      let response = await handleStaticRequest(request, options);
      if (!response) {
        const result = await handleRoute(request, options);
        response = await cacheJsonResponse(request, result);
      }

      return cors ? applyCorsHeaders(response, cors.headers) : response;
    }
  };
};
