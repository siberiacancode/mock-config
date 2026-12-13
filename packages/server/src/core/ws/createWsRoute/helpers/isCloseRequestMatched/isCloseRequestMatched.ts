import type { CloseWsRequestArtifact, Entries, WsCloseParams } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isCloseRequestMatched = (
  close: Pick<WsCloseParams, 'code' | 'reason'>,
  entities: CloseWsRequestArtifact['config']['entities']
) => {
  if (!entities) return true;

  const entityEntries = Object.entries(entities) as Entries<Required<typeof entities>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = close[entityName];

    const comparator = isComparator(valueOrComparator)
      ? valueOrComparator
      : equals(valueOrComparator);

    return evaluateComparator({ actual: actualEntity, comparator });
  });
};
