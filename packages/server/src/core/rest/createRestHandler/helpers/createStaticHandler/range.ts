import type { ByteRange } from '@/utils/types';

type RangeResult = 'unsatisfiable' | ByteRange | undefined;

export const parseRange = (header: string | null, size: number): RangeResult => {
  if (!header) return;

  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match) return;

  const [, first, last] = match;
  if (!first && !last) return;

  const lastByte = size - 1;
  if (!first) {
    const suffixLength = Number(last);
    if (!suffixLength || !size) return 'unsatisfiable';

    return { start: Math.max(0, size - suffixLength), end: lastByte };
  }

  const start = Number(first);
  const end = last ? Math.min(Number(last), lastByte) : lastByte;
  if (start > end) return 'unsatisfiable';

  return { start, end };
};
