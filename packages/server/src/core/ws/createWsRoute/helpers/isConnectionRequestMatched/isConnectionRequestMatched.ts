import type { Entries, WsConnectionMatch } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

export const isConnectionRequestMatched = (
  request: {
    headers: Record<string, string>;
    cookies: Record<string, string | undefined>;
    queries: Record<string, string | string[]>;
  },
  match: WsConnectionMatch | undefined
) => {
  if (!match) return true;

  const matchEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return matchEntries.every(([field, condition]) => {
    const actual = request[field];

    if (isComparator(condition)) {
      return evaluateComparator({ actual, comparator: condition });
    }

    const propertyEntries = Object.entries(condition);
    return propertyEntries.every(([key, expected]) => {
      const actualKey = field === 'headers' ? key.toLowerCase() : key;
      const actualValue = actual[actualKey];

      const comparator = isComparator(expected) ? expected : equals(expected);

      return evaluateComparator({ actual: actualValue, comparator });
    });
  });
};
