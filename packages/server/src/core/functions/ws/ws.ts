import type { BaseWsRequestConfig, Data, WsHandler, WsSettings } from '@/utils/types';

import { ws as wsInterceptors } from '@/core/interceptors';

interface WsRequestInput {
  response?: Data;
}

const createReplyWsFactory =
  <Type extends 'connection' | 'message'>(type: Type) =>
  <Input extends WsRequestInput = {}>(
    data: WsHandler<Type, Input['response']>,
    { match = {}, ...settings }: WsSettings & Pick<BaseWsRequestConfig<Type>, 'match'> = {}
  ): BaseWsRequestConfig<Type> => ({
    kind: 'ws',
    type,
    data,
    match,
    settings
  });

const createEventWsFactory =
  <Type extends 'close' | 'error'>(type: Type) =>
  <Input extends WsRequestInput = {}>(
    data: WsHandler<Type, Input['response']>,
    { match = {} }: Pick<BaseWsRequestConfig<Type>, 'match'> = {}
  ): BaseWsRequestConfig<Type> => ({
    kind: 'ws',
    type,
    data,
    match
  });

export const ws = {
  ...wsInterceptors,
  connection: createReplyWsFactory('connection'),
  message: createReplyWsFactory('message'),
  error: createEventWsFactory('error'),
  close: createEventWsFactory('close')
};
