import type { Cookies, SerializeOptions } from 'cookie';

import type { BodyEntity, MappedEntity } from './entities';
import type { Interceptor } from './interceptors';
import type { MaybePromise } from './utils';
import type { Data } from './values';
import type { Broadcast } from './ws';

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
  broadcast: Broadcast;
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
  data: RestDataResponse;
  match?: RestEntitiesByEntityName<RestMethod>;
  method: RestMethod;
  path: RegExp | RestPathString;
  settings?: RestSettings;
  weight: number;
}
