import type { Entries, ErrorWsRequestArtifact, WsErrorParams } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isErrorRequestMatched = (
  error: WsErrorParams['error'],
  entities: ErrorWsRequestArtifact['config']['entities']
) => {
  if (!entities) return true;

  const entityEntries = Object.entries(entities) as Entries<Required<typeof entities>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = error[entityName];

    const comparator = isComparator(valueOrComparator)
      ? valueOrComparator
      : equals(valueOrComparator);

    return evaluateComparator({ actual: actualEntity, comparator });
  });
};
