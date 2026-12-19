import type { Entries, WsCloseMatch, WsCloseParams } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

export const isCloseRequestMatched = (
  close: Pick<WsCloseParams, 'code' | 'reason'>,
  match: WsCloseMatch | undefined
) => {
  if (!match) return true;

  const matchEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return matchEntries.every(([field, condition]) => {
    const actual = close[field];

    const comparator = isComparator(condition) ? condition : equals(condition);

    return evaluateComparator({ actual, comparator });
  });
};
