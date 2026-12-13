import type { Entries, WsErrorMatch } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

export const isErrorRequestMatched = (
  error: Error & { code?: string },
  match: WsErrorMatch | undefined
) => {
  if (!match) return true;

  const matchEntries = Object.entries(match) as Entries<Required<typeof match>>;

  return matchEntries.every(([field, condition]) => {
    const actual = error[field];

    const comparator = isComparator(condition) ? condition : equals(condition);

    return evaluateComparator({ actual, comparator });
  });
};
