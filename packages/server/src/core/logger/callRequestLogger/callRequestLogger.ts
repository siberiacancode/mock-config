import type { Logger, LoggerOptions, LoggerTokens } from '@/utils/types';

import type { RequestLogParams } from '../helpers';

import { filterTokens, formatTokens, requestTokens } from '../helpers';

const DEFAULT_REQUEST_LOGGER_OPTIONS: LoggerOptions<'request'> = {
  type: true,
  id: true,
  timestamp: true,
  method: true,
  url: true
};

interface CallRequestLoggerParams extends RequestLogParams {
  logger?: Logger<'request'>;
}

export const callRequestLogger = ({ logger, ...input }: CallRequestLoggerParams) => {
  const tokens: LoggerTokens<'request'> = { ...requestTokens(input), type: 'request' };
  const options = logger?.options ?? DEFAULT_REQUEST_LOGGER_OPTIONS;

  const filteredTokens = filterTokens(tokens, options);

  if (logger?.rewrite) {
    logger.rewrite(filteredTokens);
    return filteredTokens;
  }

  const formattedTokens = formatTokens(filteredTokens);
  console.dir(formattedTokens, { depth: null });
  return filteredTokens;
};
