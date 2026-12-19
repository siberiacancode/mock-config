import type {
  Data,
  Interceptor,
  InterceptorName,
  WsInterceptorMeta,
  WsResponseInterceptor,
  WsResponseInterceptorHandlerParams
} from '@/utils/types';

import { INTERCEPTOR_NAME } from '@/utils/constants';

interface CallWsResponseInterceptors {
  componentInterceptors?: Interceptor[];
  serverInterceptors?: Interceptor[];
}

export const callWsResponseInterceptors = async (
  {
    meta,
    data,
    ...params
  }: WsResponseInterceptorHandlerParams & { meta: WsInterceptorMeta; data: Data },
  { componentInterceptors = [], serverInterceptors = [] }: CallWsResponseInterceptors
) => {
  let updatedData = data;

  const interceptorNames: InterceptorName[] = [
    'ws.response.all',
    `ws.response.${meta.event}`,
    ...(meta.event === 'message' && meta.messageType === 'raw'
      ? (['ws.response.raw'] as const)
      : []),
    ...(meta.event === 'message' && meta.messageType === 'graphql-ws'
      ? (['graphql.response.subscription'] as const)
      : [])
  ];

  const responseInterceptors = [...componentInterceptors, ...serverInterceptors].filter(
    (interceptor): interceptor is WsResponseInterceptor =>
      interceptorNames.includes(interceptor[INTERCEPTOR_NAME])
  );

  for (const responseInterceptor of responseInterceptors) {
    updatedData = await responseInterceptor(updatedData, params);
  }
  return updatedData;
};
