import { describe, expect, it } from 'vitest';

import type { WsFrame } from '@/utils/types';

import { equals } from '../../../../entities';
import { isRawRequestMatched } from './isRawRequestMatched';

const textFrame = (raw: string): WsFrame => ({ raw, isBinary: false });
const binaryFrame = (raw: Uint8Array): WsFrame => ({ raw, isBinary: true });

describe('isRawRequestMatched', () => {
  it('Should match route configuration without entities', () => {
    expect(isRawRequestMatched(textFrame('ping'), undefined)).toBe(true);
  });

  it('Should match route configuration with empty entities', () => {
    expect(isRawRequestMatched(textFrame('ping'), {})).toBe(true);
  });

  it('Should match by isBinary', () => {
    expect(isRawRequestMatched(textFrame('ping'), { isBinary: false })).toBe(true);
    expect(isRawRequestMatched(textFrame('ping'), { isBinary: true })).toBe(false);
  });

  it('Should match by isBinary comparator', () => {
    expect(isRawRequestMatched(textFrame('ping'), { isBinary: equals(false) })).toBe(true);
    expect(isRawRequestMatched(textFrame('ping'), { isBinary: equals(true) })).toBe(false);
  });

  it('Should give the untouched text payload to the raw predicate', () => {
    expect(isRawRequestMatched(textFrame('ping'), { raw: (raw) => raw === 'ping' })).toBe(true);
    expect(isRawRequestMatched(textFrame('ping'), { raw: (raw) => raw === 'pong' })).toBe(false);
  });

  it('Should give the untouched bytes to the raw predicate for a binary frame', () => {
    const payload = new Uint8Array([0, 1, 254]);

    expect(
      isRawRequestMatched(binaryFrame(payload), {
        raw: (raw) => raw === payload
      })
    ).toBe(true);
    expect(
      isRawRequestMatched(binaryFrame(payload), {
        raw: (raw) => raw instanceof Uint8Array && raw.length === 1
      })
    ).toBe(false);
  });

  it('Should match only when every entity is matched', () => {
    const frame = textFrame('ping');
    const isPing = (raw: string | Uint8Array) => raw.toString() === 'ping';

    expect(isRawRequestMatched(frame, { isBinary: false, raw: isPing })).toBe(true);
    expect(isRawRequestMatched(frame, { isBinary: true, raw: isPing })).toBe(false);
  });
});
