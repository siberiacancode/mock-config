import type { Entries, RestMatch, RestRequestArtifact } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

export const isRestRequestMatched = (
  request: {
    body?: unknown;
    cookies: Record<string, unknown>;
    headers: Record<string, unknown>;
    params: Record<string, unknown>;
    queries: Record<string, unknown>;
  },
  match: RestRequestArtifact['match']
) => {
  if (!match) return true;

  const matchEntries = Object.entries(match) as Entries<Required<RestMatch>>;

  return matchEntries.every(([field, condition]) => {
    if (isComparator(condition)) {
      return evaluateComparator({ actual: request[field], comparator: condition });
    }

    if (field === 'body') {
      return evaluateComparator({
        actual: request[field],
        comparator: equals(condition)
      });
    }

    const propertyEntries = Object.entries(condition) as Entries<typeof condition>;

    return propertyEntries.every(([key, expected]) => {
      // Fetch and Express expose header names in lowercase.
      const actualKey = field === 'headers' ? key.toLowerCase() : key;
      const actualValue = request[field][actualKey];

      const comparator = isComparator(expected) ? expected : equals(expected);

      return evaluateComparator({ actual: actualValue, comparator });
    });
  });
};
