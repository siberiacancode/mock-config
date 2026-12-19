import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/comparators';
import { closeRouteConfigSchema } from './closeRouteConfigSchema';

const data = () => ({ ok: true });

describe('closeRouteConfigSchema: match', () => {
  it('Should accept a route without match conditions', () => {
    expect(closeRouteConfigSchema.safeParse({ kind: 'ws', type: 'close', data }).success).toBe(
      true
    );
  });

  it('Should accept supported match conditions', () => {
    const parseResult = closeRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'close',
      data,
      match: { code: 1000, reason: 'normal closure' }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should accept comparators in match conditions', () => {
    const parseResult = closeRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'close',
      data,
      match: { code: equals(1000) }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should reject an invalid code condition', () => {
    const parseResult = closeRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'close',
      data,
      match: { code: '1000' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject unsupported match fields', () => {
    const parseResult = closeRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'close',
      data,
      match: { message: 'normal closure' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should return error on settings', () => {
    const parseResult = closeRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'close',
      data,
      settings: { delay: 100 }
    });
    expect(parseResult.success).toBe(false);
  });
});
