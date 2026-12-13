import type { Entries, RestEntitiesByEntityName, RestRequestArtifact } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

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

  const entityEntries = Object.entries(match) as Entries<Required<RestEntitiesByEntityName>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    if (isComparator(valueOrComparator)) {
      return evaluateComparator({ actual: request[entityName], comparator: valueOrComparator });
    }

    if (entityName === 'body') {
      return evaluateComparator({
        actual: request[entityName],
        comparator: equals(valueOrComparator)
      });
    }

    const mappedEntityEntries = Object.entries(valueOrComparator) as Entries<
      typeof valueOrComparator
    >;

    return mappedEntityEntries.every(([entityPropertyKey, valueOrComparator]) => {
      // Fetch and Express expose header names in lowercase.
      const actualPropertyKey =
        entityName === 'headers' ? entityPropertyKey.toLowerCase() : entityPropertyKey;
      const actualPropertyValue = request[entityName][actualPropertyKey];

      const comparator = isComparator(valueOrComparator)
        ? valueOrComparator
        : equals(valueOrComparator);

      return evaluateComparator({ actual: actualPropertyValue, comparator });
    });
  });
};
