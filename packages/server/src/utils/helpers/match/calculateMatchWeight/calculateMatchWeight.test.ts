import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/comparators';
import { calculateMatchWeight } from './calculateMatchWeight';

describe('calculateMatchWeight', () => {
  it('Should return 0 when match is absent', () => {
    expect(calculateMatchWeight()).toBe(0);
  });

  it('Should sum keys of REST conditions', () => {
    expect(
      calculateMatchWeight({
        headers: { key: 'value' },
        cookies: { key: 'value' },
        queries: { key: 'value' },
        params: { key: 'value' },
        body: { key: 'value' }
      })
    ).toBe(5);
  });

  it('Should count an array body once', () => {
    expect(calculateMatchWeight({ body: [{ key: 'value' }] })).toBe(1);
  });

  it('Should sum keys of GraphQL conditions', () => {
    expect(
      calculateMatchWeight({
        headers: { key: 'value' },
        cookies: { key: 'value' },
        queries: { key: 'value' },
        variables: { key: 'value' }
      })
    ).toBe(4);
  });

  it('Should sum keys of WebSocket connection conditions', () => {
    expect(
      calculateMatchWeight({
        cookies: { token: 'value' },
        headers: { 'x-api-key': 'value', 'x-request-id': 'value' }
      })
    ).toBe(3);
  });

  it('Should count each WebSocket message condition once', () => {
    expect(calculateMatchWeight({ isBinary: false, raw: () => true })).toBe(2);
  });

  it('Should count a comparator once', () => {
    expect(calculateMatchWeight({ isBinary: equals(false) })).toBe(1);
  });
});
