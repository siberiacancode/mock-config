import type {
  GraphQLResponseInterceptorParams,
  HttpInterceptorMeta,
  HttpResponseInterceptor,
  HttpResponseInterceptorHandlerParams,
  Interceptor,
  InterceptorName,
  RestResponseInterceptorParams
} from '@/utils/types';

import { callResponseLogger } from '@/core/logger';
import { INTERCEPTOR_NAME } from '@/utils/constants';

export const callHttpResponseInterceptors = async (
  meta: HttpInterceptorMeta,
  params:
    | Omit<GraphQLResponseInterceptorParams, 'log'>
    | Omit<RestResponseInterceptorParams, 'log'>,
  response: Response,
  interceptors: Interceptor[]
) => {
  const interceptorNames: InterceptorName[] = [
    'http.response.all',
    ...(meta.type === 'rest'
      ? (['rest.response.all', `rest.response.${meta.method}`] as const)
      : []),
    ...(meta.type === 'graphql'
      ? (['graphql.response.all', `graphql.response.${meta.operationType}`] as const)
      : [])
  ];

  const responseInterceptors = interceptors.filter(
    (interceptor): interceptor is HttpResponseInterceptor =>
      interceptorNames.includes(interceptor[INTERCEPTOR_NAME])
  );

  for (const interceptor of responseInterceptors) {
    // ✅ important: fetch and Response.redirect can return responses with immutable headers.
    const writable = new Response(response.body, response);
    const log: HttpResponseInterceptorHandlerParams['log'] = (logger) =>
      callResponseLogger({ logger, meta, requestFields: params, response: writable });

    const result = await interceptor(writable, { ...params, log });

    if (!(result instanceof Response)) {
      throw new TypeError('HTTP response interceptor must return a Response');
    }

    response = result;
  }

  return response;
};
