import type {
  RequestOptions,
  RestDataResponse,
  RestDataResponseFunction,
  RestParams
} from '@/utils/types';

import { REST_FILE_CONFIG, REST_POLLING_CONFIG } from '@/utils/constants';
import { isGeneratorFunction } from '@/utils/helpers';

import type { RestFileObject, RestPollingObject } from '../../../../functions/rest/rest';

import { createGenerator, createPolling } from '../../../../functions/shared/helpers';
import { createDataResponse } from '../../../../http/response';
import { createFileResponse } from '../createFileResponse/createFileResponse';

const REST_POLLING_STATE = Symbol('mock-config-server.rest.pollingState');

interface RestPollingState {
  readonly [REST_POLLING_STATE]: true;
  getNextItem: () => RestPollingObject['polling'][number] | undefined;
}

const isRestFile = (data: unknown): data is RestFileObject =>
  typeof data === 'object' && data !== null && REST_FILE_CONFIG in data;

const isRestPolling = (data: unknown): data is RestPollingObject =>
  typeof data === 'object' && data !== null && REST_POLLING_CONFIG in data;

const isRestPollingState = (data: unknown): data is RestPollingState =>
  typeof data === 'object' && data !== null && REST_POLLING_STATE in data;

const callRestHandler = async (handler: RestDataResponseFunction, params: RestParams) => {
  const response = await handler(params);

  if (!(response instanceof Response)) {
    throw new TypeError('REST handler must return a Response');
  }

  return response;
};

export const createRestData = (data: RestDataResponse): RestDataResponse => {
  if (isGeneratorFunction(data)) {
    return createGenerator(data) as RestDataResponseFunction;
  }

  if (isRestPolling(data)) {
    const state: RestPollingState = {
      [REST_POLLING_STATE]: true,
      getNextItem: createPolling(data.polling)
    };

    return state;
  }

  return data;
};

export const resolveRestData = async (
  data: RestDataResponse,
  params: RestParams,
  status: number,
  options?: RequestOptions
): Promise<Response> => {
  if (typeof data === 'function') {
    return callRestHandler(data as RestDataResponseFunction, params);
  }

  const fileOptions = {
    attachment: true,
    readFile: options?.readFile,
    status
  };

  if (isRestFile(data)) {
    return createFileResponse(data.file, fileOptions);
  }

  if (isRestPollingState(data)) {
    const item = data.getNextItem();

    if (!item) {
      return new Response(null, { status: 404 });
    }

    if ('handler' in item) {
      return callRestHandler(item.handler, params);
    }

    if ('file' in item) {
      return createFileResponse(item.file, fileOptions);
    }

    return createDataResponse(item.response, status);
  }

  return createDataResponse(data, status);
};
