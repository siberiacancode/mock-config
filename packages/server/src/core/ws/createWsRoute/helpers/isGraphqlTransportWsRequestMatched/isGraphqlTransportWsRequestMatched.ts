import type { Entries, GraphqlTransportWsMatch, PlainObject } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

export const isGraphqlTransportWsRequestMatched = (
  variables: PlainObject | null | undefined,
  match: GraphqlTransportWsMatch | undefined
) => {
  if (!match) return true;

  const matchEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return matchEntries.every(([_, condition]) => {
    const comparator = isComparator(condition) ? condition : equals(condition);

    return evaluateComparator({ actual: variables, comparator });
  });
};
