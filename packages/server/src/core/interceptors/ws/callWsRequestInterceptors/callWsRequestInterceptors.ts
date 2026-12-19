import type {
  Interceptor,
  InterceptorName,
  WsInterceptorMeta,
  WsRequestInterceptor,
  WsRequestInterceptorHandlerParams
} from '@/utils/types';

import { INTERCEPTOR_NAME } from '@/utils/constants';

export const callWsRequestInterceptors = async (
  { meta, ...params }: WsRequestInterceptorHandlerParams & { meta: WsInterceptorMeta },
  interceptors: Interceptor[]
) => {
  const interceptorNames: InterceptorName[] = [
    'ws.request.all',
    `ws.request.${meta.event}`,
    ...(meta.event === 'message' && meta.messageType === 'raw'
      ? (['ws.request.raw'] as const)
      : []),
    ...(meta.event === 'message' && meta.messageType === 'graphql-ws'
      ? (['graphql.request.subscription'] as const)
      : [])
  ];

  const requestInterceptors = interceptors.filter(
    (interceptor): interceptor is WsRequestInterceptor =>
      interceptorNames.includes(interceptor[INTERCEPTOR_NAME])
  );

  for (const requestInterceptor of requestInterceptors) {
    await requestInterceptor(params);
  }
};
