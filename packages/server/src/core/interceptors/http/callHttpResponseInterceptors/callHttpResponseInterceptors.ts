import type { Request, Response } from 'express';

import type {
  Data,
  HttpInterceptorMeta,
  HttpResponseInterceptor,
  HttpResponseInterceptorHandlerParams,
  Interceptor,
  InterceptorName
} from '@/utils/types';

import { callResponseLogger } from '@/core/logger';
import { INTERCEPTOR_NAME } from '@/utils/constants';
import { sleep } from '@/utils/helpers';

interface CallHttpResponseInterceptorsParams {
  data: Data;
  meta: HttpInterceptorMeta;
  request: Request;
  response: Response;
}

interface CallHttpResponseInterceptors {
  componentInterceptors?: Interceptor[];
  serverInterceptors?: Interceptor[];
}

export const callHttpResponseInterceptors = async (
  { data, meta, request, response }: CallHttpResponseInterceptorsParams,
  { componentInterceptors = [], serverInterceptors = [] }: CallHttpResponseInterceptors
) => {
  const getRequestHeader: HttpResponseInterceptorHandlerParams['getRequestHeader'] = (field) =>
    request.headers[field];
  const getRequestHeaders: HttpResponseInterceptorHandlerParams['getRequestHeaders'] = () =>
    request.headers;

  const getResponseHeader: HttpResponseInterceptorHandlerParams['getResponseHeader'] = (field) =>
    response.getHeader(field);
  const getResponseHeaders: HttpResponseInterceptorHandlerParams['getResponseHeaders'] = () =>
    response.getHeaders();

  const setHeader: HttpResponseInterceptorHandlerParams['setHeader'] = (field, value) => {
    response.set(field, value);
  };
  const appendHeader: HttpResponseInterceptorHandlerParams['appendHeader'] = (field, value) => {
    response.append(field, value);
  };

  const setStatusCode: HttpResponseInterceptorHandlerParams['setStatusCode'] = (statusCode) => {
    response.statusCode = statusCode;
  };

  const getCookie: HttpResponseInterceptorHandlerParams['getCookie'] = (name) =>
    request.cookies[name];
  const setCookie: HttpResponseInterceptorHandlerParams['setCookie'] = (name, value, options) => {
    if (options) {
      response.cookie(name, value, options);
      return;
    }
    response.cookie(name, value);
  };
  const clearCookie: HttpResponseInterceptorHandlerParams['clearCookie'] = (name, options) => {
    response.clearCookie(name, options);
  };

  const attachment: HttpResponseInterceptorHandlerParams['attachment'] = (filename) => {
    response.attachment(filename);
  };

  const log: HttpResponseInterceptorHandlerParams['log'] = (logger) =>
    callResponseLogger({ logger, data, request, response });

  const setDelay: HttpResponseInterceptorHandlerParams['setDelay'] = async (delay) => {
    await sleep(delay);
  };

  const responseInterceptorFnParams: HttpResponseInterceptorHandlerParams = {
    request,
    response,
    setDelay,
    setStatusCode,
    setHeader,
    appendHeader,
    getRequestHeader,
    getRequestHeaders,
    getResponseHeader,
    getResponseHeaders,
    setCookie,
    getCookie,
    clearCookie,
    attachment,
    log
  };

  let updatedData = data;
  const interceptorNames: InterceptorName[] = [
    'http.response.all',
    ...(meta.type === 'rest'
      ? (['rest.response.all', `rest.response.${meta.method}`] as const)
      : []),
    ...(meta.type === 'graphql'
      ? (['graphql.response.all', `graphql.response.${meta.operationType}`] as const)
      : [])
  ];

  const responseInterceptors = [...componentInterceptors, ...serverInterceptors].filter(
    (interceptor): interceptor is HttpResponseInterceptor =>
      interceptorNames.includes(interceptor[INTERCEPTOR_NAME])
  );

  for (const responseInterceptor of responseInterceptors) {
    updatedData = await responseInterceptor(updatedData, responseInterceptorFnParams);
  }
  return updatedData;
};
