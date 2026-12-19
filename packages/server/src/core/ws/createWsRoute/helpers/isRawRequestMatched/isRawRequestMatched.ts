import type { RawWsRequestArtifact, WsFrame } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

export const isRawRequestMatched = (
  frame: WsFrame,
  entities: RawWsRequestArtifact['config']['entities']
) => {
  if (!entities) return true;

  const { isBinary, raw } = entities;

  if (isBinary !== undefined) {
    const comparator = isComparator(isBinary) ? isBinary : equals(isBinary);
    if (!evaluateComparator({ actual: frame.isBinary, comparator })) return false;
  }

  return raw?.(frame.raw) ?? true;
};
