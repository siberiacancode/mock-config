import type {
  RestDataResponse,
  RestDataResponseFunction,
  RestRequestArtifact
} from '@/utils/types';

import { REST_FILE_CONFIG, REST_POLLING_CONFIG } from '@/utils/constants';
import { isGeneratorFunction } from '@/utils/helpers';

import type { RestFileObject, RestPollingObject } from '../../../../functions/rest/rest';

import { createGenerator, createPolling } from '../../../../functions/shared/helpers';
import { createDataResponse } from '../../../../http/response';
import { createFileResponse } from '../createFileResponse/createFileResponse';

type RestHandler = RestRequestArtifact['data'];

const isRestFile = (data: unknown): data is RestFileObject =>
  typeof data === 'object' && data !== null && REST_FILE_CONFIG in data;

const isRestPolling = (data: unknown): data is RestPollingObject =>
  typeof data === 'object' && data !== null && REST_POLLING_CONFIG in data;

const createHandlerErrorResponse = (request: Request, error: unknown) => {
  request.signal.throwIfAborted();

  const failure = error instanceof Error ? error : new Error(String(error));
  const path = new URL(request.url).pathname;
  console.error(`${request.method} ${path} ${failure.stack ?? failure.message}`);

  return new Response(failure.message, { status: 500 });
};

const prepareHandler =
  (handler: RestDataResponseFunction): RestHandler =>
  async (params) => {
    let response;
    try {
      response = await handler(params);
    } catch (error) {
      return createHandlerErrorResponse(params.request, error);
    }

    if (!(response instanceof Response)) {
      throw new TypeError('REST handler must return a Response');
    }

    return response;
  };

const prepareFile =
  (path: string, status: number): RestHandler =>
  (_, options) =>
    createFileResponse(path, status, options);

const preparePolling = (items: RestPollingObject['polling'], status: number): RestHandler => {
  const responses = items.map((item) => {
    const { time } = item;
    if ('handler' in item) return { time, respond: prepareHandler(item.handler) };
    if ('file' in item) return { time, respond: prepareFile(item.file, status) };
    return { time, respond: () => createDataResponse(item.response, status) };
  });
  const next = createPolling(responses);

  return (params, options) => {
    const item = next();
    if (!item) return new Response(null, { status: 404 });

    return item.respond(params, options);
  };
};

export const createRestData = (data: RestDataResponse, status = 200): RestHandler => {
  if (isGeneratorFunction(data)) return prepareHandler(createGenerator(data));
  if (typeof data === 'function') return prepareHandler(data as RestDataResponseFunction);
  if (isRestFile(data)) return prepareFile(data.file, status);
  if (isRestPolling(data)) return preparePolling(data.polling, status);

  return () => createDataResponse(data, status);
};
