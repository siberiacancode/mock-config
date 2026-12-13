import type { graphql, http, rest, ws } from '../../core/interceptors';
import type { INTERCEPTOR_NAME } from '../constants';
import type { ApiContext } from './context';
import type { GraphQLParams } from './graphql';
import type { Logger, LoggerTokens } from './logger';
import type { RestParams } from './rest';
import type { ApiType } from './shared';
import type { LeafKeys, MaybePromise } from './utils';
import type { WsConnectionParams, WsEvent, WsFrame, WsMessageType } from './ws';

interface RequestLog {
  log: (logger?: Logger<'request'>) => Partial<LoggerTokens<'request'>>;
}

interface ResponseLog {
  log: (logger?: Logger<'response'>) => Promise<Partial<LoggerTokens<'response'>>>;
}

export type RestRequestInterceptorParams = Pick<
  RestParams,
  'broadcast' | 'context' | 'cookies' | 'params' | 'queries' | 'request' | 'setDelay'
> & { body?: any } & RequestLog;

export type RestResponseInterceptorParams = Omit<RestParams, 'body'> & { body?: any } & ResponseLog;

interface GraphQLFields {
  operationName?: string;
  query: string;
}

export type GraphQLRequestInterceptorParams = Omit<
  GraphQLParams,
  'clearCookie' | 'match' | 'setCookie'
> &
  GraphQLFields &
  RequestLog;

export type GraphQLResponseInterceptorParams = GraphQLParams & GraphQLFields & ResponseLog;

export type HttpRequestInterceptorHandlerParams =
  | (GraphQLRequestInterceptorParams & { params?: never })
  | (RestRequestInterceptorParams & { operationName?: never; query?: never; variables?: never });

export type HttpResponseInterceptorHandlerParams =
  | (GraphQLResponseInterceptorParams & { params?: never; attachment?: never })
  | (RestResponseInterceptorParams & { operationName?: never; query?: never; variables?: never });

export type HttpRequestInterceptorHandler<Params = HttpRequestInterceptorHandlerParams> = (
  params: Params
) => MaybePromise<void>;

export type HttpResponseInterceptorHandler<Params = HttpResponseInterceptorHandlerParams> = (
  response: Response,
  params: Params
) => MaybePromise<Response>;

export interface WsRequestInterceptorHandlerParams extends WsConnectionParams {
  code?: number;
  error?: Error;
  frame?: WsFrame;
  reason?: string;
}

export type WsRequestInterceptorHandler = (
  params: WsRequestInterceptorHandlerParams
) => MaybePromise<void>;

export type WsResponseInterceptorHandlerParams = WsRequestInterceptorHandlerParams;

export type WsResponseInterceptorHandler<Data = any> = (
  data: Data,
  params: WsResponseInterceptorHandlerParams
) => any;

export type HttpInterceptorMeta = ApiContext & {
  id: number;
  timestamp: number;
};

export type WsInterceptorMeta =
  | {
      type: Extract<ApiType, 'ws'>;
      event: Exclude<WsEvent, 'message'>;
    }
  | {
      type: Extract<ApiType, 'ws'>;
      event: Extract<WsEvent, 'message'>;
      messageType: WsMessageType;
    };

export type InterceptorName = LeafKeys<{
  http: typeof http;
  rest: typeof rest;
  graphql: typeof graphql;
  ws: typeof ws;
}>;

export type RequestInterceptorName = Extract<InterceptorName, `${string}.request.${string}`>;
export type ResponseInterceptorName = Extract<InterceptorName, `${string}.response.${string}`>;

export type HttpRequestInterceptor = HttpRequestInterceptorHandler & {
  [INTERCEPTOR_NAME]: RequestInterceptorName;
};
export type WsRequestInterceptor = WsRequestInterceptorHandler & {
  [INTERCEPTOR_NAME]: RequestInterceptorName;
};

export type HttpResponseInterceptor = HttpResponseInterceptorHandler & {
  [INTERCEPTOR_NAME]: ResponseInterceptorName;
};
export type WsResponseInterceptor = WsResponseInterceptorHandler & {
  [INTERCEPTOR_NAME]: ResponseInterceptorName;
};

export type Interceptor =
  | HttpRequestInterceptor
  | HttpResponseInterceptor
  | WsRequestInterceptor
  | WsResponseInterceptor;
