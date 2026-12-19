import type { Logger, LoggerOptions, LoggerTokens } from '@/utils/types';

import type { RequestLogParams } from '../helpers';

import { filterTokens, formatTokens, requestTokens } from '../helpers';

const DEFAULT_RESPONSE_LOGGER_OPTIONS: LoggerOptions<'response'> = {
  type: true,
  id: true,
  timestamp: true,
  method: true,
  url: true,
  statusCode: true,
  data: true
};

interface CallResponseLoggerParams extends RequestLogParams {
  logger?: Logger<'response'>;
  response: Response;
}

const readResponseData = async (response: Response) => {
  if (!response.body) return;
  if (response.headers.get('content-disposition')?.toLowerCase().startsWith('attachment')) return;

  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  // ✅ important: text() waits for the stream to close, which would block delivery of an open event stream.
  if (type === 'text/event-stream') return;

  const text = await response.clone().text();
  if (type !== 'application/json' && !type?.endsWith('+json')) return text;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

export const callResponseLogger = async ({
  logger,
  response,
  ...input
}: CallResponseLoggerParams) => {
  const options = logger?.options ?? DEFAULT_RESPONSE_LOGGER_OPTIONS;
  const tokens: LoggerTokens<'response'> = {
    ...requestTokens(input),
    type: 'response',
    timestamp: Date.now(),
    statusCode: response.status,
    data: options.data ? await readResponseData(response) : undefined
  };

  const filteredTokens = filterTokens(tokens, options);

  if (logger?.rewrite) {
    logger.rewrite(filteredTokens);
    return filteredTokens;
  }

  const formattedTokens = formatTokens(filteredTokens);
  console.dir(formattedTokens, { depth: null });
  return filteredTokens;
};
