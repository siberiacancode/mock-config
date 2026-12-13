import type { graphql, http, rest, ws } from '../../core/interceptors';
import type { INTERCEPTOR_NAME } from '../constants';
import type { ApiContext, WsEventContext } from './context';
import type { Logger, LoggerTokens } from './logger';
import type { RestParams } from './rest';
import type { ApiType } from './shared';
import type { LeafKeys, MaybePromise } from './utils';
import type { WsCloseParams, WsErrorParams, WsEvent, WsFrame, WsMessageType, WsSocket } from './ws';

export type HttpRequestInterceptorHandlerParams = Pick<
  RestParams,
  'context' | 'cookies' | 'params' | 'queries' | 'request' | 'setDelay'
> & {
  body?: any;
  log: (logger?: Logger<'request'>) => Partial<LoggerTokens<'request'>>;
};

export type HttpRequestInterceptorHandler = (
  params: HttpRequestInterceptorHandlerParams
) => MaybePromise<void>;

export type HttpResponseInterceptorHandlerParams = Omit<RestParams, 'body'> & {
  body?: any;
  log: (logger?: Logger<'response'>) => Promise<Partial<LoggerTokens<'response'>>>;
};

export type HttpResponseInterceptorHandler = (
  response: Response,
  params: HttpResponseInterceptorHandlerParams
) => MaybePromise<Response>;

export interface WsRequestInterceptorHandlerParams {
  code?: WsCloseParams['code'];
  error?: WsErrorParams['error'];
  event: WsEventContext;
  frame?: WsFrame;
  reason?: WsCloseParams['reason'];
  socket: WsSocket;
  broadcast: <Response = unknown>(response: Response) => void;
  send: <Response = unknown>(response: Response) => void;
  setDelay: (delay: number) => Promise<void>;
}

export type WsRequestInterceptorHandler = (
  params: WsRequestInterceptorHandlerParams
) => MaybePromise<void>;

export interface WsResponseInterceptorHandlerParams {
  code?: WsCloseParams['code'];
  event: WsEventContext;
  frame?: WsFrame;
  reason?: WsCloseParams['reason'];
  socket: WsSocket;
  broadcast: <Response = unknown>(response: Response) => void;
  send: <Response = unknown>(response: Response) => void;
  setDelay: (delay: number) => Promise<void>;
}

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
