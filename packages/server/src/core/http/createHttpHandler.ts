import { parseCookie } from 'cookie';

import type {
  Broadcast,
  GraphQLRequestArtifact,
  Interceptor,
  MockServerEngine,
  RestRequestArtifact
} from '@/utils/types';

import { graphQLError, handleGraphQLRequest } from '@/core/graphql';
import { collectFields, isPlainObject, normalizeUrl, parseRequestBody } from '@/utils/helpers';

import { resolveRouteResponse } from '../rest/createRestHandler/helpers';
import {
  extractPathParams,
  isRestRequestMatched,
  matchRestRequestArtifacts
} from '../rest/createRestRoute/helpers';

export const createHttpHandler = (
  artifacts: { rest: RestRequestArtifact[]; graphql: GraphQLRequestArtifact[] },
  broadcast: Broadcast,
  serverInterceptors: Interceptor[] = []
): MockServerEngine['handleRequest'] => {
  let requestId = 0;

  return async (request, options) => {
    const id = ++requestId;
    const timestamp = Date.now();
    const url = new URL(request.url);
    const requestPath = normalizeUrl(url.pathname);
    const matchedArtifacts = matchRestRequestArtifacts({
      artifacts: artifacts.rest,
      meta: {
        method: request.method.toLowerCase(),
        path: requestPath
      }
    });

    const isGet = request.method === 'GET';
    const path = requestPath === '/' ? '' : requestPath;
    const hasGraphQL =
      (isGet || request.method === 'POST') &&
      artifacts.graphql.some((artifact) => artifact.baseUrl === path);

    if (!hasGraphQL && !matchedArtifacts.length) return new Response(null, { status: 404 });

    const cookies = parseCookie(request.headers.get('cookie') ?? '');
    const queries = collectFields(url.searchParams);
    const headers = Object.fromEntries(request.headers);

    let body;

    try {
      if (!isGet) body = await parseRequestBody(request);
    } catch (error) {
      // ✅ important: Fetch formData() throws TypeError for malformed multipart or URL-encoded bodies.
      if (error instanceof SyntaxError || error instanceof TypeError) {
        if (hasGraphQL) return graphQLError(400, 'Invalid request body');
        return new Response(null, { status: 400 });
      }

      throw error;
    }

    const input = isGet ? queries : body;
    const tryGraphQL =
      hasGraphQL && (!matchedArtifacts.length || (isPlainObject(input) && 'query' in input));
    if (tryGraphQL) {
      const response = await handleGraphQLRequest(
        artifacts.graphql,
        { request, path, broadcast, cookies, queries, headers, body, id, timestamp },
        serverInterceptors
      );
      if (response) return response;
    }

    for (const artifact of matchedArtifacts) {
      let params;

      try {
        params = extractPathParams(artifact, requestPath);
      } catch (error) {
        if (error instanceof URIError) {
          return new Response(null, { status: 400 });
        }

        throw error;
      }

      const values = { broadcast, cookies, params, queries, ...(!isGet && { body }) };
      if (!isRestRequestMatched({ ...values, headers }, artifact.match)) continue;

      return resolveRouteResponse(
        request,
        artifact,
        values,
        serverInterceptors,
        {
          type: 'rest',
          method: artifact.method,
          id,
          timestamp
        },
        options
      );
    }

    if (tryGraphQL) return graphQLError(400, 'Invalid GraphQL document');
    return new Response(null, { status: 404 });
  };
};
