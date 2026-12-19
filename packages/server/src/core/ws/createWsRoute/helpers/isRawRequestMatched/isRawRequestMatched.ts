import type { WsFrame, WsRawEntitiesByEntityName } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isRawRequestMatched = (
  frame: WsFrame,
  match: WsRawEntitiesByEntityName | undefined
) => {
  if (!match) return true;

  const { isBinary, raw } = match;

  if (isBinary !== undefined) {
    const comparator = isComparator(isBinary) ? isBinary : equals(isBinary);
    if (!evaluateComparator({ actual: frame.isBinary, comparator })) return false;
  }

  return raw?.(frame.raw) ?? true;
};
