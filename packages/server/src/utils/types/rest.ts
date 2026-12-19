import type { Interceptor } from './interceptors';
import type { BodyMatch, PropertyMatch } from './match';
import type { HttpParams } from './shared';
import type { MaybePromise } from './utils';
import type { Data, Query } from './values';

export type RestMethod = 'delete' | 'get' | 'options' | 'patch' | 'post' | 'put';

export type RestMatchField = 'body' | 'cookies' | 'headers' | 'params' | 'queries';

export type RestMatchCondition<Field extends RestMatchField = RestMatchField> = Field extends 'body'
  ? BodyMatch
  : PropertyMatch;

export type RestMatchFieldsByMethod = {
  [Method in RestMethod]: Method extends 'get' ? Exclude<RestMatchField, 'body'> : RestMatchField;
};

export type RestMatch<Method extends RestMethod = RestMethod> = {
  [Field in RestMatchFieldsByMethod[Method]]?: RestMatchCondition<Field>;
};

export interface RestSettings {
  readonly delay?: number;
  readonly status?: number;
}

export type RestParams<
  Method extends RestMethod = RestMethod,
  Queries = Query,
  Body = any,
  Params = Record<string, string>
> = HttpParams<Queries> & {
  match: RestMatch<Method>;
  params: Params;
  attachment: (response: Response, filename: string) => void;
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
  match?: RestMatch<Method>;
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
  match?: RestMatch<RestMethod>;
  method: RestMethod;
  path: RegExp | RestPathString;
  settings?: RestSettings;
  weight: number;
}
