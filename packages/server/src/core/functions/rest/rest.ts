import type {
  BaseRestRequestConfig,
  Data,
  MaybePromise,
  RestEntitiesByEntityName,
  RestFileResponse,
  RestMethod,
  RestParams,
  RestRequestConfig,
  RestSettings
} from '@/utils/types';

import { rest as restInterceptors } from '@/core/interceptors';

import type { RestSseClient } from './helpers';

import { createStreamResponse } from './helpers';

const REST_FILE_CONFIG = Symbol('mock-config-server.rest.file');
const REST_POLLING_CONFIG = Symbol('mock-config-server.rest.polling');

interface RestRequestInput<Method extends RestMethod = RestMethod> {
  body?: Method extends 'get' ? never : unknown;
  params?: unknown;
  queries?: unknown;
  response?: unknown;
}

type RestFactorySettings<Method extends RestMethod> = RestSettings & {
  match?: RestEntitiesByEntityName<Method>;
};

type RestInlineResponse<Input extends RestRequestInput> = Input['response'] extends Data
  ? Input['response']
  : boolean | number | string | Record<string, unknown> | unknown[] | null | void;

type RestHandlerParams<Method extends RestMethod, Input extends RestRequestInput> = RestParams<
  Method,
  Input extends { queries: infer Queries } ? Queries : RestParams['queries'],
  Input extends { body: infer Body } ? Body : any,
  Input extends { params: infer Params } ? Params : RestParams['params']
>;

type RestGeneratorFunction<Method extends RestMethod, Input extends RestRequestInput> = (
  params: RestHandlerParams<Method, Input>
) => Generator<MaybePromise<Response>, MaybePromise<Response>, RestHandlerParams<Method, Input>>;

interface RestFileObject {
  file: RestFileResponse;
  readonly [REST_FILE_CONFIG]: true;
}

type RestPollingItem<Method extends RestMethod, Input extends RestRequestInput> =
  | { file: RestFileResponse; time?: number }
  | { handler: (params: RestHandlerParams<Method, Input>) => MaybePromise<Response>; time?: number }
  | { response: RestInlineResponse<Input>; time?: number };

type RestPolling<Method extends RestMethod, Input extends RestRequestInput> = RestPollingItem<
  Method,
  Input
>[];

export interface RestPollingObject<
  Method extends RestMethod = RestMethod,
  Input extends RestRequestInput = RestRequestInput
> {
  polling: RestPolling<Method, Input>;
  readonly [REST_POLLING_CONFIG]: true;
}

export const isRestFile = (data: unknown): data is RestFileObject =>
  typeof data === 'object' && data !== null && REST_FILE_CONFIG in data;

export const isRestPolling = (data: unknown): data is RestPollingObject =>
  typeof data === 'object' && data !== null && REST_POLLING_CONFIG in data;

type RestConfig<Method extends RestMethod, Input extends RestRequestInput> =
  | ((params: RestHandlerParams<Method, Input>) => MaybePromise<Response>)
  | RestFileObject
  | RestGeneratorFunction<Method, Input>
  | RestInlineResponse<Input>
  | RestPollingObject<Method, Input>;

const createRestFactory = <Method extends RestMethod>(method: Method) => {
  function createRequestConfig<Input extends RestRequestInput<Method> = RestRequestInput<Method>>(
    path: RestRequestConfig['path'],
    config: RestConfig<Method, Input>,
    settings?: RestFactorySettings<Method>
  ): BaseRestRequestConfig<Method> {
    const { match = {}, ...routeSettings } = settings ?? {};

    return {
      kind: 'rest',
      method,
      path,
      data: config,
      match,
      settings: routeSettings
    };
  }

  return createRequestConfig;
};

const createSseRestFactory = <Method extends 'get' | 'post'>(method: Method) => {
  const createRequestConfig = createRestFactory(method);

  function createSseRequestConfig<
    Input extends RestRequestInput<Method> = RestRequestInput<Method>,
    Message extends string = string
  >(
    path: RestRequestConfig['path'],
    handler: (
      params: RestHandlerParams<Method, Input> & { client: RestSseClient<Message> }
    ) => MaybePromise<void>,
    settings?: RestFactorySettings<Method>
  ): BaseRestRequestConfig<Method> {
    return createRequestConfig<Input>(
      path,
      (params: RestHandlerParams<Method, Input>) =>
        createStreamResponse<Message>(
          params.request.signal,
          (client) => handler({ ...params, client }),
          settings?.status
        ),
      settings
    );
  }

  return createSseRequestConfig;
};

const file = (path: RestFileResponse): RestFileObject => ({
  [REST_FILE_CONFIG]: true,
  file: path
});

const polling = <
  Method extends RestMethod = RestMethod,
  Input extends RestRequestInput<Method> = RestRequestInput<Method>
>(
  value: RestPollingObject<Method, Input>['polling']
): RestPollingObject<Method, Input> => ({
  [REST_POLLING_CONFIG]: true,
  polling: value
});

export const rest = {
  ...restInterceptors,
  delete: createRestFactory('delete'),
  file,
  get: createRestFactory('get'),
  options: createRestFactory('options'),
  patch: createRestFactory('patch'),
  polling,
  post: createRestFactory('post'),
  put: createRestFactory('put'),
  sse: createSseRestFactory('get'),
  stream: createSseRestFactory('post')
};
