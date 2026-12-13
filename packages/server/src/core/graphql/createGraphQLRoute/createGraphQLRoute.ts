import type {
  GraphQLDataResponseGenerator,
  GraphQLParams,
  GraphQLRequestArtifact,
  GraphQLRequestConfig,
  Interceptor
} from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';
import { getGraphQLInput, isGeneratorFunction, parseGraphQLQuery, sleep } from '@/utils/helpers';

import { createGenerator, createPolling } from '../../functions/shared/helpers';
import { createDataResponse } from '../../rest/createRestHandler/helpers';
import { responseHelpers } from '../../rest/createRestHandler/helpers/responseHelpers/responseHelpers';
import { isGraphQLRequestMatched, matchGraphQLRequestArtifacts } from './helpers';

export const graphQLError = (status: number, message: string) =>
  Response.json({ errors: [{ message }] }, { status });

export const createGraphQLData = ({
  data,
  settings
}: GraphQLRequestConfig): GraphQLRequestArtifact['data'] => {
  if (isGeneratorFunction(data)) return createGenerator(data as GraphQLDataResponseGenerator);

  if (typeof data === 'object' && GRAPHQL_POLLING_CONFIG in data) {
    const next = createPolling(data.polling);
    return (params) => {
      const item = next();
      if (!item) return graphQLError(404, 'No polling responses configured');
      return 'handler' in item
        ? item.handler(params)
        : createDataResponse(item.response, settings?.status);
    };
  }

  return data as GraphQLRequestArtifact['data'];
};

interface GraphQLRequestFields extends Pick<
  GraphQLParams,
  'body' | 'broadcast' | 'cookies' | 'queries' | 'request'
> {
  headers: Record<string, string>;
  id: number;
  path: string;
  timestamp: number;
}

export const handleGraphQLRequest = async (
  artifacts: GraphQLRequestArtifact[],
  {
    request,
    body,
    broadcast,
    cookies,
    queries,
    headers,
    path,
    id,
    timestamp
  }: GraphQLRequestFields,
  serverInterceptors: Interceptor[]
) => {
  const isGet = request.method === 'GET';
  const input = getGraphQLInput(isGet ? queries : body, isGet);
  if (!input) return graphQLError(400, 'Invalid GraphQL request');

  const { query, variables } = input;
  const operation = parseGraphQLQuery(query, input.operationName);
  // ✅ important: A REST search can also have a query field. Only a parsed document claims the request.
  if (!operation) return;
  if (!operation.operationType || operation.operationType === 'subscription') {
    return graphQLError(400, 'Invalid GraphQL document or operation name');
  }

  const { operationName, operationType } = operation;
  if (isGet && operationType === 'mutation') {
    return graphQLError(405, 'Mutations require POST');
  }

  try {
    const artifact = matchGraphQLRequestArtifacts({ artifacts, meta: { path, ...operation } }).find(
      ({ match }) => isGraphQLRequestMatched({ cookies, queries, headers, variables }, match)
    );

    if (!artifact) return graphQLError(404, 'No matching GraphQL mock');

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
    const fields = { request, body, broadcast, cookies, queries, variables, context: {}, setDelay };
    await callHttpRequestInterceptors(meta, { ...fields, operationName, query }, [
      ...serverInterceptors,
      ...componentInterceptors
    ]);

    const { setCookie, clearCookie } = responseHelpers;
    const params = { ...fields, match, setCookie, clearCookie };
    let response =
      typeof data === 'function' ? await data(params) : createDataResponse(data, settings?.status);
    if (!(response instanceof Response))
      throw new TypeError('GraphQL handler must return a Response');

    if (operationType === 'query' && !response.headers.has('Cache-Control')) {
      response = new Response(response.body, response);
      response.headers.set('Cache-Control', 'no-cache');
    }

    if (settings?.delay) await setDelay(settings.delay);

    return await callHttpResponseInterceptors(meta, { ...params, operationName, query }, response, [
      ...componentInterceptors,
      ...serverInterceptors
    ]);
  } catch (error) {
    request.signal.throwIfAborted();
    return graphQLError(500, error instanceof Error ? error.message : 'GraphQL request failed');
  }
};
