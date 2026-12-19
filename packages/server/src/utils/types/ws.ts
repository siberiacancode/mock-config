import type { Cookies } from 'cookie';

import type { WsEventContext } from './context';
import type {
  MappedEntity,
  WsCloseCodeEntity,
  WsCloseReasonEntity,
  WsErrorCodeEntity,
  WsErrorMessageEntity,
  WsIsBinaryEntity,
  WsRawEntity
} from './entities';
import type { GraphQLIdentifier, GraphQLTransportWsOperationType } from './graphql';
import type { GraphqlTransportWsRouteConfig } from './graphql-transport-ws';
import type { Interceptor } from './interceptors';
import type { MaybePromise } from './utils';
import type { Data } from './values';

export interface WsTransport {
  close: (code?: number, reason?: string) => void;
  send: (message: string | Uint8Array) => void;
}

export interface WsConnection {
  close: WsTransport['close'];
  context: Record<string, any>;
  id: number;
  timestamp: number;
  send: (data: unknown) => void;
}

export interface WsConnectionEvents {
  onClose: (code: number, reason: string) => Promise<void>;
  onError: (error: Error) => Promise<void>;
  onMessage: (message: string | Uint8Array) => Promise<void>;
}

export type Broadcast = (data: unknown) => void;

export type WsEvent = 'close' | 'error' | 'message' | 'open';
export type WsMessageType = 'graphql-ws' | 'raw';

export interface WsSettings {
  readonly delay?: number;
}

export interface WsFrameBinary {
  isBinary: true;
  raw: Uint8Array;
}
export interface WsFrameText {
  isBinary: false;
  raw: string;
}
export type WsFrame = WsFrameBinary | WsFrameText;

interface BaseWsRequestArtifact {
  baseUrl: string;
  componentInterceptors?: Interceptor[];
  weight: number;
}

/* connection */

export type WsConnectionEntityName = 'cookies' | 'headers' | 'queries';
export type WsConnectionEntitiesByEntityName = {
  [EntityName in WsConnectionEntityName]?: MappedEntity;
};

export interface WsConnectionParams {
  broadcast: Broadcast;
  connection: WsConnection;
  cookies: Cookies;
  event: WsEventContext;
  queries: Record<string, string | string[]>;
  request: Request;
  setDelay: (delay: number) => Promise<void>;
}

export type WsMessageParams = WsConnectionParams & WsFrame;

export interface WsCloseParams extends WsConnectionParams {
  code: number;
  reason: string;
}

export interface WsErrorParams extends WsConnectionParams {
  error: Error;
}

export interface WsRawEntitiesByEntityName {
  isBinary?: WsIsBinaryEntity;
  raw?: WsRawEntity;
}

export interface WsErrorEntitiesByEntityName {
  code?: WsErrorCodeEntity;
  message?: WsErrorMessageEntity;
}

export interface WsCloseEntitiesByEntityName {
  code?: WsCloseCodeEntity;
  reason?: WsCloseReasonEntity;
}

interface WsEvents {
  close: { params: WsCloseParams; match: WsCloseEntitiesByEntityName };
  connection: { params: WsConnectionParams; match: WsConnectionEntitiesByEntityName };
  error: { params: WsErrorParams; match: WsErrorEntitiesByEntityName };
  message: { params: WsMessageParams; match: WsRawEntitiesByEntityName };
}

export type BaseWsRequestConfig<Type extends keyof WsEvents> = {
  kind: 'ws';
  match?: WsEvents[Type]['match'];
  type: Type;
  data: (params: WsEvents[Type]['params']) => MaybePromise<Data>;
} & (Type extends 'connection' | 'message' ? { settings?: WsSettings } : {});

export type WsRequestConfig = {
  [Type in keyof WsEvents]: BaseWsRequestConfig<Type>;
}[keyof WsEvents];

export type WsArtifacts = {
  [Type in keyof WsEvents]: (BaseWsRequestConfig<Type> & BaseWsRequestArtifact)[];
};

export interface GraphqlTransportWsRequestArtifact extends BaseWsRequestArtifact {
  config: GraphqlTransportWsRouteConfig;
  identifier: GraphQLIdentifier;
  operationType: GraphQLTransportWsOperationType;
  type: 'graphql-ws';
}
