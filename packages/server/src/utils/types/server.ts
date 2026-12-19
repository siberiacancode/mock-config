import type { Arguments } from 'yargs';

import type { Cors } from './cors';
import type { GraphQLRequestConfig } from './graphql';
import type { GraphqlTransportWsRequestConfig } from './graphql-transport-ws';
import type { Interceptor } from './interceptors';
import type { RestRequestConfig } from './rest';
import type { MaybePromise } from './utils';
import type { WsConnectionEvents, WsRequestConfig, WsTransport } from './ws';

interface StaticPathObject {
  path: `/${string}`;
  prefix: `/${string}`;
}
export type StaticPath = `/${string}` | (`/${string}` | StaticPathObject)[] | StaticPathObject;

export type Port = number;
export type BaseUrl = `/${string}`;

export interface BaseServerConfig {
  baseUrl?: BaseUrl;
  cors?: Cors;
  host?: string;
  interceptors?: Interceptor[];
  port?: Port;
  staticPath?: StaticPath;
}

export type MockServerCliArgv = Arguments<{
  baseUrl?: BaseUrl;
  host?: string;
  port?: number;
  staticPath?: `/${string}`;
  config?: string;
  watch?: boolean;
}>;

export type ReadFile = (path: string) => MaybePromise<Uint8Array<ArrayBuffer> | null>;

export interface RequestOptions {
  readFile?: ReadFile;
}

export interface MockServerEngine {
  handleConnection: (request: Request, transport: WsTransport) => WsConnectionEvents;
  handleRequest: (request: Request, options?: RequestOptions) => Promise<Response>;
}

export interface MockServerComponent {
  baseUrl?: BaseUrl;
  configs: Array<
    GraphQLRequestConfig | GraphqlTransportWsRequestConfig | RestRequestConfig | WsRequestConfig
  >;
  interceptors?: Interceptor[];
  name?: string;
}

export interface MockServerSettings extends BaseServerConfig {}

export interface MockServerConfig {
  components: MockServerComponent[];
  settings: MockServerSettings;
}
