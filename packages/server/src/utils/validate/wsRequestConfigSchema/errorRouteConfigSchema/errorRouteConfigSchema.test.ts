import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/entities';
import { errorRouteConfigSchema } from './errorRouteConfigSchema';

const data = () => ({ ok: true });

describe('errorRouteConfigSchema: entities', () => {
  it('Should pass route config without entities', () => {
    expect(errorRouteConfigSchema.safeParse({ kind: 'ws', type: 'error', data }).success).toBe(
      true
    );
  });

  it('Should pass supported entities', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: 'ECONNRESET', message: 'socket error' }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should pass comparator entities', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: equals('ECONNRESET') }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should return error on invalid message entity', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { message: 1 }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should return error on invalid code entity', () => {
    const parseResult = errorRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'error',
      data,
      match: { code: 1000 }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should return error on unsupported entity name', () => {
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
