import { describe, expect, it, vi } from 'vitest';

import { wsRequestConfigSchema } from '@/utils/validate';

import { ws } from './ws';

describe('ws', () => {
  it.each(['connection', 'message'] as const)('Should build a flat %s config', (type) => {
    const handler = vi.fn();
    const config = ws[type](handler);
    expect(config).toStrictEqual({ kind: 'ws', type, data: handler, match: {}, settings: {} });
    expect(wsRequestConfigSchema.safeParse(config).success).toBe(true);
  });

  it.each(['close', 'error'] as const)('Should build a flat %s config', (type) => {
    const handler = vi.fn();
    const config = ws[type](handler);
    expect(config).toStrictEqual({ kind: 'ws', type, data: handler, match: {} });
    expect(wsRequestConfigSchema.safeParse(config).success).toBe(true);
  });

  it('Should keep match separate from settings for each event', () => {
    const handler = vi.fn();
    const connection = { headers: { key: 'value' } };
    const message = { isBinary: false, raw: (raw: string | Uint8Array) => raw === 'ping' };
    const close = { code: 1000, reason: 'normal closure' };
    const error = { code: 'ECONNRESET', message: 'socket error' };

    expect(ws.connection(handler, { match: connection }).match).toBe(connection);
    expect(ws.message(handler, { match: message, delay: 5 })).toStrictEqual({
      kind: 'ws',
      type: 'message',
      data: handler,
      match: message,
      settings: { delay: 5 }
    });
    expect(ws.close(handler, { match: close }).match).toBe(close);
    expect(ws.error(handler, { match: error }).match).toBe(error);
  });

  it('Should reject nested routes and entities', () => {
    const data = vi.fn();
    expect(wsRequestConfigSchema.safeParse({ type: 'raw', routes: [{ data }] }).success).toBe(
      false
    );
    expect(
      wsRequestConfigSchema.safeParse({ kind: 'ws', type: 'message', data, entities: {} }).success
    ).toBe(false);
  });
});
