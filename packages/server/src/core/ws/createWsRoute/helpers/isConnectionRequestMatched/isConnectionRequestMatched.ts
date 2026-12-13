import type { Entries, WsConnectionEntitiesByEntityName } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isConnectionRequestMatched = (
  request: {
    headers: Record<string, string>;
    cookies: Record<string, string | undefined>;
    queries: Record<string, string | string[]>;
  },
  match: WsConnectionEntitiesByEntityName | undefined
) => {
  if (!match) return true;

  const entityEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = request[entityName];

    if (isComparator(valueOrComparator)) {
      return evaluateComparator({ actual: actualEntity, comparator: valueOrComparator });
    }

    const mappedEntityEntries = Object.entries(valueOrComparator);
    return mappedEntityEntries.every(([entityPropertyKey, propertyValueOrComparator]) => {
      const actualPropertyKey =
        entityName === 'headers' ? entityPropertyKey.toLowerCase() : entityPropertyKey;
      const actualPropertyValue = actualEntity[actualPropertyKey];

      const comparator = isComparator(propertyValueOrComparator)
        ? propertyValueOrComparator
        : equals(propertyValueOrComparator);

      return evaluateComparator({ actual: actualPropertyValue, comparator });
    });
  });
};
