import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/comparators';
import { connectionRouteConfigSchema } from './connectionRouteConfigSchema';

const data = () => ({ ok: true });

describe('connectionRouteConfigSchema: match', () => {
  it('Should accept a route without match conditions', () => {
    expect(
      connectionRouteConfigSchema.safeParse({ kind: 'ws', type: 'connection', data }).success
    ).toBe(true);
  });

  it('Should accept supported match conditions', () => {
    const parseResult = connectionRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'connection',
      data,
      match: {
        headers: { key: 'value' },
        cookies: { token: 'abc' },
        queries: { room: 'public' }
      }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should accept comparators in match conditions', () => {
    const parseResult = connectionRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'connection',
      data,
      match: { queries: equals({ room: 'public' }) }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should reject an invalid headers condition', () => {
    const parseResult = connectionRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'connection',
      data,
      match: { headers: 'value' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject unsupported match fields', () => {
    const parseResult = connectionRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'connection',
      data,
      match: { params: { key: 'value' } }
    });
    expect(parseResult.success).toBe(false);
  });
});
