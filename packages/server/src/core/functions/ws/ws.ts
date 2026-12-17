import type {
  BaseWsRequestConfig,
  Data,
  WsFrame,
  WsFrameBinary,
  WsFrameText,
  WsHandler,
  WsSettings
} from '@/utils/types';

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

type MatchedMessageFactory<Frame extends WsFrame> = <Input extends WsRequestInput = {}>(
  data: WsHandler<'message', Input['response'], Frame>,
  options: WsSettings & {
    match: {
      isBinary: Frame['isBinary'];
      raw?: (raw: Frame['raw']) => boolean;
    };
  }
) => BaseWsRequestConfig<'message'>;

const message = createReplyWsFactory('message');

export const ws = {
  ...wsInterceptors,
  connection: createReplyWsFactory('connection'),
  // ✅ important: isRawRequestMatched checks isBinary before the raw predicate and handler run.
  message: message as MatchedMessageFactory<WsFrameText> &
    MatchedMessageFactory<WsFrameBinary> &
    typeof message,
  error: createEventWsFactory('error'),
  close: createEventWsFactory('close')
};
