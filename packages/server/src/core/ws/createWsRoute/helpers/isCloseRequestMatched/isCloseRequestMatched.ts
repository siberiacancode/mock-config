import type { Entries, WsCloseEntitiesByEntityName, WsCloseParams } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isCloseRequestMatched = (
  close: Pick<WsCloseParams, 'code' | 'reason'>,
  match: WsCloseEntitiesByEntityName | undefined
) => {
  if (!match) return true;

  const entityEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = close[entityName];

    const comparator = isComparator(valueOrComparator)
      ? valueOrComparator
      : equals(valueOrComparator);

    return evaluateComparator({ actual: actualEntity, comparator });
  });
};
