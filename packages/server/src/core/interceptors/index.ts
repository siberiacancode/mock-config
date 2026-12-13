import type {
  GraphQLOperationType,
  HttpRequestInterceptor,
  HttpRequestInterceptorHandler,
  HttpResponseInterceptor,
  HttpResponseInterceptorHandler,
  InterceptorName,
  RestMethod,
  WsEvent,
  WsMessageType,
  WsRequestInterceptor,
  WsRequestInterceptorHandler,
  WsResponseInterceptor,
  WsResponseInterceptorHandler
} from '@/utils/types';

import { createInterceptor } from '@/utils/helpers';

const createInterceptorFactories =
  <Handler extends (...args: any[]) => any, Result>() =>
  <const Names extends readonly string[]>(prefix: string, names: Names) =>
    Object.fromEntries(
      names.map((name) => [
        name,
        (interceptor: Handler): Result =>
          createInterceptor(`${prefix}.${name}` as InterceptorName, interceptor) as Result
      ])
    ) as { [Name in Names[number]]: (interceptor: Handler) => Result };

const httpRequest = createInterceptorFactories<
  HttpRequestInterceptorHandler,
  HttpRequestInterceptor
>();
const httpResponse = createInterceptorFactories<
  HttpResponseInterceptorHandler,
  HttpResponseInterceptor
>();
const wsRequest = createInterceptorFactories<WsRequestInterceptorHandler, WsRequestInterceptor>();
const wsResponse = createInterceptorFactories<
  WsResponseInterceptorHandler,
  WsResponseInterceptor
>();

type HttpInterceptorName = 'all';
const HTTP_NAMES = ['all'] satisfies HttpInterceptorName[];
export const http = {
  request: httpRequest('http.request', HTTP_NAMES),
  response: httpResponse('http.response', HTTP_NAMES)
};

type RestInterceptorName = 'all' | RestMethod;
const REST_NAMES = [
  'all',
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options'
] satisfies RestInterceptorName[];
export const rest = {
  request: httpRequest('rest.request', REST_NAMES),
  response: httpResponse('rest.response', REST_NAMES)
};

type GraphqlInterceptorName = 'all' | GraphQLOperationType;
const GRAPHQL_NAMES = ['all', 'query', 'mutation'] satisfies GraphqlInterceptorName[];
export const graphql = {
  request: {
    ...httpRequest('graphql.request', GRAPHQL_NAMES),
    ...wsRequest('graphql.request', ['subscription'])
  },
  response: {
    ...httpResponse('graphql.response', GRAPHQL_NAMES),
    ...wsResponse('graphql.response', ['subscription'])
  }
};

// ✅ important:
// raw is the message subtype of the default websocket protocol, graphql-ws messages are covered
// by graphql.request.subscription instead
type WsInterceptorName = 'all' | Extract<WsMessageType, 'raw'> | WsEvent;
const WS_NAMES = ['all', 'open', 'close', 'error', 'message', 'raw'] satisfies WsInterceptorName[];
export const ws = {
  request: wsRequest('ws.request', WS_NAMES),
  response: wsResponse('ws.response', WS_NAMES)
};

export * from './http/callHttpRequestInterceptors/callHttpRequestInterceptors';
export * from './http/callHttpResponseInterceptors/callHttpResponseInterceptors';
export * from './ws/callWsRequestInterceptors/callWsRequestInterceptors';
export * from './ws/callWsResponseInterceptors/callWsResponseInterceptors';
