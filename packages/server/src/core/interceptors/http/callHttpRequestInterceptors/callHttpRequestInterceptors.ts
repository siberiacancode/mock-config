import type { Request } from 'express';

import type {
  HttpInterceptorMeta,
  HttpRequestInterceptor,
  HttpRequestInterceptorHandlerParams,
  Interceptor,
  InterceptorName
} from '@/utils/types';

import { callRequestLogger } from '@/core/logger';
import { INTERCEPTOR_NAME } from '@/utils/constants';
import { sleep } from '@/utils/helpers';

interface CallHttpRequestInterceptorsParams {
  meta: HttpInterceptorMeta;
  request: Request;
}

export const callHttpRequestInterceptors = async (
  { meta, request }: CallHttpRequestInterceptorsParams,
  interceptors: Interceptor[]
) => {
  const getHeader: HttpRequestInterceptorHandlerParams['getHeader'] = (field) =>
    request.headers[field];
  const getHeaders: HttpRequestInterceptorHandlerParams['getHeaders'] = () => request.headers;

  const getCookie: HttpRequestInterceptorHandlerParams['getCookie'] = (name) =>
    request.cookies[name];

  const log: HttpRequestInterceptorHandlerParams['log'] = (logger) =>
    callRequestLogger({ logger, request });

  const setDelay: HttpRequestInterceptorHandlerParams['setDelay'] = async (delay) => {
    await sleep(delay);
  };

  const requestInterceptorFnParams: HttpRequestInterceptorHandlerParams = {
    request,
    setDelay,
    getHeader,
    getHeaders,
    getCookie,
    log
  };

  const interceptorNames: InterceptorName[] = [
    'http.request.all',
    ...(meta.type === 'rest' ? (['rest.request.all', `rest.request.${meta.method}`] as const) : []),
    ...(meta.type === 'graphql'
      ? (['graphql.request.all', `graphql.request.${meta.operationType}`] as const)
      : [])
  ];

  const requestInterceptors = interceptors.filter(
    (interceptor): interceptor is HttpRequestInterceptor =>
      interceptorNames.includes(interceptor[INTERCEPTOR_NAME])
  );

  for (const requestInterceptor of requestInterceptors) {
    await requestInterceptor(requestInterceptorFnParams);
  }
};
