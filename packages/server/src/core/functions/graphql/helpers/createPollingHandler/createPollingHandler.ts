import type { GraphQLDataResponseFunction, GraphQLPollingItem } from '@/utils/types';

import { createPolling } from '../../../shared/helpers';

export const createPollingHandler = (
  polling: GraphQLPollingItem[]
): GraphQLDataResponseFunction => {
  const getNextItem = createPolling(polling);

  return async (params) => {
    const item = getNextItem();
    if (!item) return params.next() as any;

    return typeof item.data === 'function' ? item.data(params) : item.data;
  };
};
