import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/comparators';
import { errorRouteConfigSchema } from './errorRouteConfigSchema';

const data = () => ({ ok: true });

describe('errorRouteConfigSchema: match', () => {
  it('Should accept a route without match conditions', () => {
    expect(errorRouteConfigSchema.safeParse({ kind: 'ws', type: 'error', data }).success).toBe(
      true
    );
  });

  it('Should accept supported match conditions', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: 'ECONNRESET', message: 'socket error' }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should accept comparators in match conditions', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: equals('ECONNRESET') }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should reject an invalid message condition', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { message: 1 }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject an invalid code condition', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: 1000 }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject unsupported match fields', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { reason: 'socket error' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should return error on settings', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      settings: { delay: 100 }
    });
    expect(parseResult.success).toBe(false);
  });
});
