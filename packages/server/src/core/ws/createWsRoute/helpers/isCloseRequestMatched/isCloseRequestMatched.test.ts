import { describe, expect, it } from 'vitest';

import { equals } from '../../../../entities';
import { isCloseRequestMatched } from './isCloseRequestMatched';

const close = { code: 1000, reason: 'normal closure' };

describe('isCloseRequestMatched', () => {
  it('Should match route configuration without entities', () => {
    expect(isCloseRequestMatched(close, undefined)).toBe(true);
  });

  it('Should match by code', () => {
    expect(isCloseRequestMatched(close, { code: 1000 })).toBe(true);
    expect(isCloseRequestMatched(close, { code: 1006 })).toBe(false);
  });

  it('Should match by reason', () => {
    expect(isCloseRequestMatched(close, { reason: 'normal closure' })).toBe(true);
    expect(isCloseRequestMatched(close, { reason: 'server error' })).toBe(false);
  });

  it('Should match by comparator', () => {
    expect(isCloseRequestMatched(close, { code: equals(1000) })).toBe(true);
  });

  it('Should match only when every entity is matched', () => {
    expect(isCloseRequestMatched(close, { code: 1000, reason: 'normal closure' })).toBe(true);
    expect(isCloseRequestMatched(close, { code: 1000, reason: 'server error' })).toBe(false);
  });
});
