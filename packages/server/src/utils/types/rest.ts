import type { Cookies, SerializeOptions } from 'cookie';
import type {
  CookieOptions,
  Request as ExpressRequest,
  Response as ExpressResponse
} from 'express';

import type { BodyEntity, MappedEntity } from './entities';
import type { Interceptor } from './interceptors';
import type { MaybePromise } from './utils';
import type { Data } from './values';

export type RestMethod = 'delete' | 'get' | 'options' | 'patch' | 'post' | 'put';

export type RestEntityName = 'body' | 'cookies' | 'headers' | 'params' | 'queries';

export type RestEntity<EntityName extends RestEntityName = RestEntityName> =
  EntityName extends 'body' ? BodyEntity : MappedEntity;

export type RestEntityNamesByMethod = {
  [Method in RestMethod]: Method extends 'get' ? Exclude<RestEntityName, 'body'> : RestEntityName;
};
export type RestEntitiesByEntityName<Method extends RestMethod = RestMethod> = {
  [EntityName in RestEntityNamesByMethod[Method]]?: RestEntity<EntityName>;
};

export interface RestSettings {
  readonly delay?: number;
  readonly status?: number;
}

export type RestParams<
  Method extends RestMethod = RestMethod,
  Queries = Record<string, string | string[]>,
  Body = any,
  Params = Record<string, string>
> = {
  context: Record<string, unknown>;
  cookies: Cookies;
  match: RestEntitiesByEntityName<Method>;
  params: Params;
  queries: Queries;
  request: Request;
  attachment: (response: Response, filename: string) => void;
  clearCookie: (response: Response, name: string, options?: SerializeOptions) => void;
  setCookie: (response: Response, name: string, value: string, options?: SerializeOptions) => void;
  setDelay: (delay: number) => Promise<void>;
} & (Method extends 'get' ? {} : { body: Body });

export type RestDataResponseFunction<Method extends RestMethod = RestMethod> = (
  params: RestParams<Method>
) => MaybePromise<Response>;

type RestCookieValue = string | undefined;
type RestHeaderValue = number | string | string[] | undefined;

export interface OldRestParams<
  Method extends RestMethod = RestMethod,
  Queries = Record<string, unknown>,
  Body = Record<string, unknown>,
  Params = Record<string, unknown>,
  Response = any
> {
  entities: RestEntitiesByEntityName<Method>;
  request: Omit<ExpressRequest<Params, Response, Body, Queries>, 'queries'> & { queries: Queries };
  response: ExpressResponse;
  appendHeader: (field: string, value?: string | string[]) => void;
  attachment: (filename: string) => void;
  broadcast: <Response>(response: Response) => void;
  clearCookie: (name: string, options?: CookieOptions) => void;
  getCookie: (name: string) => RestCookieValue;
  getRequestHeader: (field: string) => RestHeaderValue;
  getRequestHeaders: () => Record<string, RestHeaderValue>;
  getResponseHeader: (field: string) => RestHeaderValue;
  getResponseHeaders: () => Record<string, RestHeaderValue>;
  next: () => void;
  setCookie: (name: string, value: string, options?: CookieOptions) => void;
  setDelay: (delay: number) => Promise<void>;
  setHeader: (field: string, value?: string | string[]) => void;
  setStatusCode: (statusCode: number) => void;
}

export interface RestPollingItem<Method extends RestMethod = RestMethod> {
  data: Data | OldRestDataResponseFunction<Method>;
  time?: number;
}

export type OldRestDataResponseFunction<Method extends RestMethod = RestMethod> = (
  params: OldRestParams<Method>
) => MaybePromise<Data>;
export type RestDataResponse<Method extends RestMethod = RestMethod> =
  | Data
  | RestDataResponseFunction<Method>;

export type RestFileResponse = string;

export type RestPathString = `/${string}`;

export interface BaseRestRequestConfig<Method extends RestMethod> {
  data: RestDataResponse<Method>;
  kind: 'rest';
  match?: RestEntitiesByEntityName<Method>;
  method: Method;
  path: RegExp | RestPathString;
  settings?: RestSettings;
}

type RestGetRequestConfig = BaseRestRequestConfig<'get'>;
type RestPostRequestConfig = BaseRestRequestConfig<'post'>;
type RestPutRequestConfig = BaseRestRequestConfig<'put'>;
type RestDeleteRequestConfig = BaseRestRequestConfig<'delete'>;
type RestPatchRequestConfig = BaseRestRequestConfig<'patch'>;
type RestOptionsRequestConfig = BaseRestRequestConfig<'options'>;
export type RestRequestConfig =
  | RestDeleteRequestConfig
  | RestGetRequestConfig
  | RestOptionsRequestConfig
  | RestPatchRequestConfig
  | RestPostRequestConfig
  | RestPutRequestConfig;

export interface RestRequestArtifact {
  baseUrl: string;
  componentInterceptors?: Interceptor[];
  data: RestDataResponse<RestMethod>;
  match?: RestEntitiesByEntityName<RestMethod>;
  method: RestMethod;
  path: RegExp | RestPathString;
  settings?: RestSettings;
  weight: number;
}
