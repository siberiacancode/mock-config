import type { Entries, WsErrorEntitiesByEntityName } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isErrorRequestMatched = (
  error: Error & { code?: string },
  match: WsErrorEntitiesByEntityName | undefined
) => {
  if (!match) return true;

  const entityEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = error[entityName];

    const comparator = isComparator(valueOrComparator)
      ? valueOrComparator
      : equals(valueOrComparator);

    return evaluateComparator({ actual: actualEntity, comparator });
  });
};
