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

export interface ByteRange {
  end: number;
  start: number;
}

export type StatFile = (path: string) => MaybePromise<{ size: number; version: string } | null>;
export type FileBytes = Uint8Array<ArrayBuffer>;
export type FileBody = FileBytes | ReadableStream<Uint8Array>;

export type ReadFile<Body extends FileBody = FileBytes> = (
  path: string,
  range?: ByteRange
) => MaybePromise<Body | null>;

export type RequestOptions =
  | { readFile?: ReadFile<FileBody>; statFile: StatFile }
  | { readFile?: ReadFile<FileBytes>; statFile?: undefined };

export interface MockServerEngine {
  handleConnection: (request: Request, transport: WsTransport) => WsConnectionEvents;
  handleRequest: (request: Request, options?: RequestOptions) => Promise<Response>;
  selectProtocol: (request: Request) => string | null;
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
