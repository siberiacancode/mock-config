import type { BaseWsRequestConfig, WsSettings } from '@/utils/types';

import { ws as wsInterceptors } from '@/core/interceptors';
import { withValidation, wsArgumentsSchema } from '@/utils/validate';

const createReplyWsFactory = <Type extends 'connection' | 'message'>(type: Type) =>
  withValidation(
    `ws.${type}`,
    wsArgumentsSchema[type],
    (
      data: BaseWsRequestConfig<Type>['data'],
      { match = {}, ...settings }: WsSettings & Pick<BaseWsRequestConfig<Type>, 'match'> = {}
    ): BaseWsRequestConfig<Type> => ({
      kind: 'ws',
      type,
      data,
      match,
      settings
    })
  );

const createEventWsFactory = <Type extends 'close' | 'error'>(type: Type) =>
  withValidation(
    `ws.${type}`,
    wsArgumentsSchema[type],
    (
      data: BaseWsRequestConfig<Type>['data'],
      { match = {} }: Pick<BaseWsRequestConfig<Type>, 'match'> = {}
    ): BaseWsRequestConfig<Type> => ({
      kind: 'ws',
      type,
      data,
      match
    })
  );

export const ws = {
  ...wsInterceptors,
  connection: createReplyWsFactory('connection'),
  message: createReplyWsFactory('message'),
  error: createEventWsFactory('error'),
  close: createEventWsFactory('close')
};
