import type {
  BaseRestRequestConfig,
  Data,
  MaybePromise,
  OldRestParams,
  RestEntitiesByEntityName,
  RestFileResponse,
  RestMethod,
  RestParams,
  RestRequestConfig,
  RestSettings
} from '@/utils/types';

import { rest as restInterceptors } from '@/core/interceptors';
import { isGeneratorFunction } from '@/utils/helpers';

import { createGenerator } from '../shared/helpers';
import { createFileHandler, createPollingHandler, formatSsePayload } from './helpers';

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

type OldRestFunction<
  Method extends RestMethod,
  Input extends RestRequestInput,
  AdditionalParams = {}
> = (
  params: OldRestParams<
    Method,
    Input['queries'],
    Input['body'],
    Input['params'],
    RestInlineResponse<Input>
  > &
    AdditionalParams
) => MaybePromise<RestInlineResponse<Input>>;

type RestHandlerParams<Method extends RestMethod, Input extends RestRequestInput> = RestParams<
  Method,
  Input extends { queries: infer Queries } ? Queries : RestParams['queries'],
  Input extends { body: infer Body } ? Body : any,
  Input extends { params: infer Params } ? Params : RestParams['params']
>;

type RestGeneratorFunction<Method extends RestMethod, Input extends RestRequestInput> = (
  params: RestHandlerParams<Method, Input>
) => Generator<
  RestInlineResponse<Input>,
  RestInlineResponse<Input> | void,
  RestHandlerParams<Method, Input>
>;

interface RestFileObject {
  file: RestFileResponse;
  readonly [REST_FILE_CONFIG]: true;
}

type RestPollingItem<Method extends RestMethod, Input extends RestRequestInput> =
  | { file: RestFileResponse; time?: number }
  | { handler: OldRestFunction<Method, Input>; time?: number }
  | { response: RestInlineResponse<Input>; time?: number };

type RestPolling<Method extends RestMethod, Input extends RestRequestInput> = RestPollingItem<
  Method,
  Input
>[];

interface RestPollingObject<Method extends RestMethod, Input extends RestRequestInput> {
  polling: RestPolling<Method, Input>;
  readonly [REST_POLLING_CONFIG]: true;
}

type RestConfig<Method extends RestMethod, Input extends RestRequestInput> =
  | ((params: RestHandlerParams<Method, Input>) => MaybePromise<Response>)
  | RestFileObject
  | RestGeneratorFunction<Method, Input>
  | RestInlineResponse<Input>
  | RestPollingObject<Method, Input>;

const resolveConfigType = <Method extends RestMethod, Input extends RestRequestInput>(
  config: RestConfig<Method, Input>
) => {
  if (typeof config === 'function') {
    if (isGeneratorFunction(config)) return { type: 'generator' as const, config };

    return { type: 'handler' as const, config };
  }

  if (typeof config === 'object' && config !== null) {
    if (REST_POLLING_CONFIG in config) return { type: 'polling' as const, config };
    if (REST_FILE_CONFIG in config) return { type: 'file' as const, config };
  }

  return { type: 'data' as const, config };
};

const createConfigResolver = <Method extends RestMethod, Input extends RestRequestInput>(
  config: RestConfig<Method, Input>,
  factorySettings: RestFactorySettings<Method> = {}
): Pick<BaseRestRequestConfig<Method>, 'data' | 'match' | 'settings'> => {
  const resolvedConfig = resolveConfigType(config);
  const { match = {}, ...settings } = factorySettings;

  switch (resolvedConfig.type) {
    case 'handler':
    case 'data': {
      return {
        data: resolvedConfig.config,
        match,
        settings
      };
    }

    case 'file': {
      return {
        data: createFileHandler(resolvedConfig.config.file),
        match,
        settings
      };
    }

    case 'polling': {
      const polling = resolvedConfig.config.polling;
      const normalizedPolling = polling.map((item) => {
        if ('handler' in item) {
          return {
            data: item.handler,
            time: item.time
          };
        }

        if ('response' in item) {
          return { data: item.response, time: item.time };
        }

        if ('file' in item) {
          return { data: createFileHandler(item.file), time: item.time };
        }

        throw new Error(`Unexpected polling item kind: ${JSON.stringify(item, null, 2)}`);
      });

      return {
        data: createPollingHandler(normalizedPolling),
        match,
        settings
      };
    }

    case 'generator': {
      const config = resolvedConfig.config as RestGeneratorFunction<Method, Input>;
      const generator = createGenerator(config);
      return { data: generator, match, settings };
    }

    default: {
      throw new Error(`Unexpected route config kind: ${JSON.stringify(config, null, 2)}`);
    }
  }
};

const createRestFactory = <Method extends RestMethod>(method: Method) => {
  function createRequestConfig<Input extends RestRequestInput<Method> = RestRequestInput<Method>>(
    path: RestRequestConfig['path'],
    config: RestConfig<Method, Input>,
    settings?: RestFactorySettings<Method>
  ): BaseRestRequestConfig<Method> {
    return {
      kind: 'rest',
      method,
      path,
      ...createConfigResolver(config, settings)
    };
  }

  return createRequestConfig;
};

interface RestSseClient<Response extends string> {
  close: () => void;
  send: (
    data: Response,
    meta?: {
      event?: string;
      id?: string;
      retry?: number;
    }
  ) => void;
}

const createSseRestFactory = <Method extends 'get' | 'post'>(method: Method) => {
  function createSseRequestConfig<
    Input extends RestRequestInput<Method> = RestRequestInput<Method>,
    Response extends string = string
  >(
    path: RestRequestConfig['path'],
    handler: OldRestFunction<Method, Input, { client: RestSseClient<Response> }>,
    settings?: RestFactorySettings<Method>
  ): BaseRestRequestConfig<Method> {
    const wrapperHandler: OldRestFunction<Method, Input> = (params) => {
      params.setHeader('connection', 'keep-alive');
      params.setHeader('content-type', 'text/event-stream');
      params.setHeader('cache-control', 'no-cache');

      const client: RestSseClient<Response> = {
        send(message, meta) {
          const payload = formatSsePayload(message, meta);
          params.response.write(payload);
        },

        close() {
          params.response.end();
        }
      };

      return handler({ ...params, client });
    };

    const { match = {}, ...routeSettings } = settings ?? {};

    return {
      kind: 'rest',
      method,
      path,
      data: wrapperHandler,
      match,
      settings: routeSettings
    };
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
