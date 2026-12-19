import { describe, expect, it } from 'vitest';

import { equals, regExp } from '../../../../comparators';
import { isErrorRequestMatched } from './isErrorRequestMatched';

const error = Object.assign(new Error('socket hang up'), {
  code: 'ECONNRESET'
});

describe('isErrorRequestMatched', () => {
  it('Should match when no conditions are specified', () => {
    expect(isErrorRequestMatched(error, undefined)).toBe(true);
  });

  it('Should match by message', () => {
    expect(isErrorRequestMatched(error, { message: 'socket hang up' })).toBe(true);
    expect(isErrorRequestMatched(error, { message: 'server error' })).toBe(false);
  });

  it('Should match by code', () => {
    expect(isErrorRequestMatched(error, { code: 'ECONNRESET' })).toBe(true);
    expect(isErrorRequestMatched(error, { code: 'WS_ERR_INVALID_UTF8' })).toBe(false);
  });

  it('Should match only when every condition is met', () => {
    expect(isErrorRequestMatched(error, { code: 'ECONNRESET', message: 'socket hang up' })).toBe(
      true
    );
    expect(isErrorRequestMatched(error, { code: 'ECONNRESET', message: 'server error' })).toBe(
      false
    );
  });

  it('Should match by comparator', () => {
    expect(isErrorRequestMatched(error, { message: equals('socket hang up') })).toBe(true);
    expect(isErrorRequestMatched(error, { message: regExp(/hang up$/) })).toBe(true);
    expect(isErrorRequestMatched(error, { message: regExp(/^hang up/) })).toBe(false);
  });

  it('Should match with an empty set of conditions', () => {
    expect(isErrorRequestMatched(error, {})).toBe(true);
  });
});
