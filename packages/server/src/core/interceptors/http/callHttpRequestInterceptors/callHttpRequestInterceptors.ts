import type {
  GraphQLRequestInterceptorParams,
  HttpInterceptorMeta,
  HttpRequestInterceptor,
  HttpRequestInterceptorHandlerParams,
  Interceptor,
  InterceptorName,
  RestRequestInterceptorParams
} from '@/utils/types';

import { callRequestLogger } from '@/core/logger';
import { INTERCEPTOR_NAME } from '@/utils/constants';

export const callHttpRequestInterceptors = async (
  meta: HttpInterceptorMeta,
  params: Omit<GraphQLRequestInterceptorParams, 'log'> | Omit<RestRequestInterceptorParams, 'log'>,
  interceptors: Interceptor[]
) => {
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

  const log: HttpRequestInterceptorHandlerParams['log'] = (logger) =>
    callRequestLogger({ logger, meta, requestFields: params });

  for (const interceptor of requestInterceptors) {
    await interceptor({ ...params, log });
  }
};
