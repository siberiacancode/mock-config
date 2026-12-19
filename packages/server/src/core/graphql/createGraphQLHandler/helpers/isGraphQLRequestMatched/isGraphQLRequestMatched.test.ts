import { describe, expect, it } from 'vitest';

import { equals, regExp } from '../../../../comparators';
import { isGraphQLRequestMatched } from './isGraphQLRequestMatched';

const createRequest = (value: object = {}) => ({
  cookies: {},
  headers: {},
  queries: {},
  variables: {},
  ...value
});

describe('isGraphQLRequestMatched', () => {
  it('Should match route configuration without match conditions', () => {
    expect(isGraphQLRequestMatched(createRequest(), undefined)).toBe(true);
  });

  it('Should match route configuration with empty match conditions', () => {
    expect(isGraphQLRequestMatched(createRequest(), {})).toBe(true);
  });

  it('Should match variables by strict equality', () => {
    const params = createRequest({ variables: { key: 'value' } });

    expect(isGraphQLRequestMatched(params, { variables: { key: 'value' } })).toBe(true);
    expect(isGraphQLRequestMatched(params, { variables: { key: 'other' } })).toBe(false);
  });

  it('Should check only the specified query parameters', () => {
    const params = createRequest({ queries: { key: 'value', extra: 'ignored' } });

    expect(isGraphQLRequestMatched(params, { queries: { key: 'value' } })).toBe(true);
    expect(isGraphQLRequestMatched(params, { queries: { key: 'other' } })).toBe(false);
  });

  it('Should match header property regardless of key casing', () => {
    const params = createRequest({ headers: { lowercase: 'value' } });

    expect(isGraphQLRequestMatched(params, { headers: { LOWERCASE: 'value' } })).toBe(true);
  });

  it('Should match by top level comparator', () => {
    const params = createRequest({ variables: { key: 'value' } });

    expect(isGraphQLRequestMatched(params, { variables: equals({ key: 'value' }) })).toBe(true);
    expect(isGraphQLRequestMatched(params, { variables: equals({ key: 'other' }) })).toBe(false);
  });

  it('Should match by property comparator', () => {
    const params = createRequest({ cookies: { token: 'abc' } });

    expect(isGraphQLRequestMatched(params, { cookies: { token: regExp(/^ab/) } })).toBe(true);
    expect(isGraphQLRequestMatched(params, { cookies: { token: regExp(/^zz/) } })).toBe(false);
  });

  it('Should match only when every condition is met', () => {
    const params = createRequest({ headers: { key: 'value' }, variables: { id: 1 } });

    expect(
      isGraphQLRequestMatched(params, { headers: { key: 'value' }, variables: { id: 1 } })
    ).toBe(true);
    expect(
      isGraphQLRequestMatched(params, { headers: { key: 'value' }, variables: { id: 2 } })
    ).toBe(false);
  });
});
