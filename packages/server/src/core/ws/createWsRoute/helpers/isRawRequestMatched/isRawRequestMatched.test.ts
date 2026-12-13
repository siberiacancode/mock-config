import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';

import type { WsFrame } from '@/utils/types';

import { equals } from '../../../../entities';
import { createWsFrame } from '../createWsFrame/createWsFrame';
import { isRawRequestMatched } from './isRawRequestMatched';

const textFrame = (raw: string): WsFrame => createWsFrame(Buffer.from(raw), false);
const binaryFrame = (raw: Buffer): WsFrame => createWsFrame(raw, true);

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

  it('Should give the untouched buffer to the raw predicate for a binary frame', () => {
    const payload = Buffer.from([0, 1, 254]);

    expect(
      isRawRequestMatched(binaryFrame(payload), {
        raw: (raw) => Buffer.isBuffer(raw) && raw.equals(payload)
      })
    ).toBe(true);
    expect(
      isRawRequestMatched(binaryFrame(payload), {
        raw: (raw) => Buffer.isBuffer(raw) && raw.equals(Buffer.from([0]))
      })
    ).toBe(false);
  });

  it('Should match only when every entity is matched', () => {
    const frame = textFrame('ping');
    const isPing = (raw: string | Buffer) => raw.toString() === 'ping';

    expect(isRawRequestMatched(frame, { isBinary: false, raw: isPing })).toBe(true);
    expect(isRawRequestMatched(frame, { isBinary: true, raw: isPing })).toBe(false);
  });
});
