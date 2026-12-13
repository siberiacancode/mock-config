import type {
  HttpInterceptorMeta,
  HttpRequestInterceptorHandlerParams,
  RestMethod
} from '@/utils/types';

export interface RequestLogParams {
  meta: HttpInterceptorMeta;
  requestFields: Pick<
    HttpRequestInterceptorHandlerParams,
    'body' | 'cookies' | 'params' | 'queries' | 'request'
  >;
}

export const requestTokens = ({
  meta,
  requestFields: { request, cookies, queries, params = {}, body }
}: RequestLogParams) => {
  const graphql = meta.type === 'graphql' ? meta : undefined;

  return {
    apiType: meta.type,
    id: meta.id,
    timestamp: meta.timestamp,
    method: request.method.toLowerCase() as RestMethod,
    url: request.url,
    graphQLOperationType: graphql?.operationType ?? null,
    graphQLOperationName: graphql?.operationName ?? null,
    graphQLQuery: graphql?.query ?? null,
    variables: graphql?.variables ?? null,
    headers: Object.fromEntries(request.headers),
    cookies,
    queries,
    params,
    body
  };
};
