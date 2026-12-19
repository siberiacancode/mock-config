import { describe, expect, it } from 'vitest';

import { equals } from '../../../../comparators';
import { isCloseRequestMatched } from './isCloseRequestMatched';

const close = { code: 1000, reason: 'normal closure' };

describe('isCloseRequestMatched', () => {
  it('Should match when no conditions are specified', () => {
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

  it('Should match only when every condition is met', () => {
    expect(isCloseRequestMatched(close, { code: 1000, reason: 'normal closure' })).toBe(true);
    expect(isCloseRequestMatched(close, { code: 1000, reason: 'server error' })).toBe(false);
  });
});
