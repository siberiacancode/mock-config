import Negotiator from 'negotiator';

import type {
  Broadcast,
  GraphQLRequestArtifact,
  GraphQLRequestConfig,
  HttpRequestFields,
  Interceptor
} from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';
import { getGraphQLInput, isGeneratorFunction, parseGraphQLQuery, sleep } from '@/utils/helpers';

import { createGenerator, createPolling } from '../../functions/shared/helpers';
import { createDataResponse, responseHelpers } from '../../http/response';
import { findGraphQLRequestArtifact, isGraphQLRequestMatched } from './helpers';

const RESPONSE_TYPES = [
  'application/json',
  'application/graphql-response+json',
  'application/json; charset=utf-8',
  'application/graphql-response+json; charset=utf-8'
];

const graphQLResponse = (request: Request, data: object, status?: number) => {
  const response = createDataResponse(data, status);
  const accept = request.headers.get('accept');
  if (accept && response.body) {
    const type = new Negotiator({ headers: { accept } }).mediaType(RESPONSE_TYPES);
    if (type) response.headers.set('Content-Type', type);
  }
  return response;
};

export const graphQLError = (request: Request, status: number, message: string) => {
  const response = graphQLResponse(request, { errors: [{ message }] }, status);
  if (status === 405) response.headers.set('Allow', 'POST');
  return response;
};

export const createGraphQLData = ({
  data,
  settings
}: GraphQLRequestConfig): GraphQLRequestArtifact['data'] => {
  if (isGeneratorFunction(data)) return createGenerator(data);

  if (typeof data === 'object' && GRAPHQL_POLLING_CONFIG in data) {
    const next = createPolling(data.polling);
    return (params) => {
      const item = next();
      if (!item) return graphQLError(params.request, 404, 'No polling responses configured');
      return 'handler' in item
        ? item.handler(params)
        : graphQLResponse(params.request, item.response, settings?.status);
    };
  }

  return data;
};

export const createGraphQLHandler =
  (
    artifacts: GraphQLRequestArtifact[],
    broadcast: Broadcast,
    serverInterceptors: Interceptor[] = []
  ) =>
  (request: Request, requestPath: string) => {
    const isGet = request.method === 'GET';
    if (!isGet && request.method !== 'POST') return;
    const path = requestPath === '/' ? '' : requestPath;
    if (!artifacts.some((artifact) => artifact.baseUrl === path)) return;

    return async ({
      body: requestBody,
      cookies,
      queries,
      headers,
      id,
      timestamp
    }: HttpRequestFields) => {
      const input = getGraphQLInput(isGet ? queries : requestBody, isGet);
      if (!input) return graphQLError(request, 400, 'Invalid GraphQL request');

      const { query, variables, body } = input;
      const operation = parseGraphQLQuery(query, input.operationName);
      if (!operation || operation.operationType === 'subscription') {
        return graphQLError(request, 400, 'Invalid GraphQL document or operation name');
      }

      const { operationName, operationType } = operation;
      if (isGet && operationType === 'mutation') {
        return graphQLError(request, 405, 'Mutations require POST');
      }

      try {
        const artifact = findGraphQLRequestArtifact({
          artifacts,
          path,
          operation,
          matches: ({ match }) =>
            isGraphQLRequestMatched({ cookies, queries, headers, variables }, match)
        });

        if (!artifact) return graphQLError(request, 404, 'No matching GraphQL mock');

        const { data, match = {}, settings, componentInterceptors = [] } = artifact;
        const meta = {
          type: 'graphql' as const,
          id,
          timestamp,
          operationType,
          operationName,
          query,
          variables
        };
        const setDelay = (ms: number) => sleep(ms, request.signal);
        const fields = {
          request,
          body,
          broadcast,
          cookies,
          queries,
          variables: variables ?? {},
          context: {},
          setDelay
        };
        await callHttpRequestInterceptors(meta, { ...fields, operationName, query }, [
          ...serverInterceptors,
          ...componentInterceptors
        ]);

        const { setCookie, clearCookie } = responseHelpers;
        const params = { ...fields, match, setCookie, clearCookie };
        let response =
          typeof data === 'function'
            ? await data(params)
            : graphQLResponse(request, data, settings?.status);
        if (!(response instanceof Response))
          throw new TypeError('GraphQL handler must return a Response');

        if (operationType === 'query' && !response.headers.has('Cache-Control')) {
          response = new Response(response.body, response);
          response.headers.set('Cache-Control', 'no-cache');
        }

        if (settings?.delay) await setDelay(settings.delay);

        return await callHttpResponseInterceptors(
          meta,
          { ...params, operationName, query },
          response,
          [...componentInterceptors, ...serverInterceptors]
        );
      } catch (error) {
        request.signal.throwIfAborted();
        return graphQLError(
          request,
          500,
          error instanceof Error ? error.message : 'GraphQL request failed'
        );
      }
    };
  };
