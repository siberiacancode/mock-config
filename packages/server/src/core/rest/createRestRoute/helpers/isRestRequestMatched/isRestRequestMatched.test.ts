import { describe, expect, it } from 'vitest';

import { equals, regExp } from '../../../../comparators';
import { isRestRequestMatched } from './isRestRequestMatched';

const createRequest = (value: object = {}) => ({
  body: {},
  cookies: {},
  headers: {},
  params: {},
  queries: {},
  ...value
});

describe('isRestRequestMatched', () => {
  it('Should match when no conditions are specified', () => {
    expect(isRestRequestMatched(createRequest(), undefined)).toBe(true);
  });

  it('Should match with an empty set of conditions', () => {
    expect(isRestRequestMatched(createRequest(), {})).toBe(true);
  });

  it('Should match body by strict equality', () => {
    const request = createRequest({ body: { key: 'value' } });

    expect(isRestRequestMatched(request, { body: { key: 'value' } })).toBe(true);
    expect(isRestRequestMatched(request, { body: { key: 'other' } })).toBe(false);
  });

  it('Should match flat body key against a nested actual body', () => {
    const request = createRequest({
      body: { key1: { nestedKey1: 'nestedValue1' }, key2: { nestedKey2: 'nestedValue2' } }
    });

    expect(
      isRestRequestMatched(request, {
        body: { 'key1.nestedKey1': 'nestedValue1', 'key2.nestedKey2': 'nestedValue2' }
      })
    ).toBe(true);
    expect(isRestRequestMatched(request, { body: { 'key1.nestedKey1': 'other' } })).toBe(false);
  });

  it('Should match an empty body condition only for an empty body', () => {
    expect(isRestRequestMatched(createRequest({ body: {} }), { body: {} })).toBe(true);
    expect(isRestRequestMatched(createRequest({ body: { key: 'value' } }), { body: {} })).toBe(
      false
    );
  });

  it('Should check only the specified query parameters', () => {
    const request = createRequest({ queries: { key: 'value', extra: 'ignored' } });

    expect(isRestRequestMatched(request, { queries: { key: 'value' } })).toBe(true);
    expect(isRestRequestMatched(request, { queries: { key: 'other' } })).toBe(false);
  });

  it('Should match header property regardless of key casing', () => {
    const request = createRequest({ headers: { lowercase: 'value' } });

    expect(isRestRequestMatched(request, { headers: { LOWERCASE: 'value' } })).toBe(true);
  });

  it('Should match by top level comparator', () => {
    const request = createRequest({ queries: { key: 'value' } });

    expect(isRestRequestMatched(request, { queries: equals({ key: 'value' }) })).toBe(true);
    expect(isRestRequestMatched(request, { queries: equals({ key: 'other' }) })).toBe(false);
  });

  it('Should match by property comparator', () => {
    const request = createRequest({ queries: { key: 'value' } });

    expect(isRestRequestMatched(request, { queries: { key: regExp(/^val/) } })).toBe(true);
    expect(isRestRequestMatched(request, { queries: { key: regExp(/^other/) } })).toBe(false);
  });

  it('Should match only when every condition is met', () => {
    const request = createRequest({ queries: { key: 'value' }, body: { id: 1 } });

    expect(isRestRequestMatched(request, { queries: { key: 'value' }, body: { id: 1 } })).toBe(
      true
    );
    expect(isRestRequestMatched(request, { queries: { key: 'value' }, body: { id: 2 } })).toBe(
      false
    );
  });
});
