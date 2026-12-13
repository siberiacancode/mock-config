import { describe, expect, it } from 'vitest';

import { equals } from '../../../../core/comparators';
import { rawRouteConfigSchema } from './rawRouteConfigSchema';

const data = () => ({ ok: true });

describe('rawRouteConfigSchema: match', () => {
  it('Should accept a route without match conditions', () => {
    expect(rawRouteConfigSchema.safeParse({ kind: 'ws', type: 'message', data }).success).toBe(
      true
    );
  });

  it('Should accept supported match conditions', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      match: { isBinary: false, raw: () => true }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should accept comparators in match conditions', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      match: { isBinary: equals(true) }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should reject an invalid isBinary condition', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      match: { isBinary: 'true' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject an invalid raw condition', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      match: { raw: 'ping' }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should reject unsupported match fields', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      match: { headers: { key: 'value' } }
    });
    expect(parseResult.success).toBe(false);
  });

  it('Should pass settings with delay', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      settings: { delay: 100 }
    });
    expect(parseResult.success).toBe(true);
  });

  it('Should return error on status in settings', () => {
    const parseResult = rawRouteConfigSchema.safeParse({
      kind: 'ws',
      type: 'message',
      data,
      settings: { status: 200 }
    });
    expect(parseResult.success).toBe(false);
  });
});
