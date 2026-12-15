import { describe, expectTypeOf, it } from 'vitest';

import { ws } from './ws';

type ServerMessage = { type: 'connected' } | { type: 'echo'; payload: string };

describe('ws types', () => {
  it('Should type connection replies and outgoing messages', () => {
    ws.connection<{ response: ServerMessage }>(({ connection, broadcast }) => {
      expectTypeOf(connection.send).parameter(0).toEqualTypeOf<ServerMessage>();
      expectTypeOf(broadcast).parameter(0).toEqualTypeOf<ServerMessage>();
      return { type: 'connected' };
    });

    // @ts-expect-error TS2345
    ws.connection<{ response: ServerMessage }>(() => ({ type: 'unknown' }));
  });

  it('Should type async message replies and preserve frame narrowing', () => {
    ws.message<{ response: ServerMessage }>(async ({ raw, isBinary, connection, broadcast }) => {
      if (isBinary) return;

      expectTypeOf(raw).toEqualTypeOf<string>();
      connection.send({ type: 'connected' });
      // @ts-expect-error TS2322
      broadcast({ type: 'echo', payload: 1 });
      return { type: 'echo', payload: raw };
    });

    // @ts-expect-error TS2345
    ws.message<{ response: ServerMessage }>(async () => ({ type: 'echo' }));
  });

  it('Should allow error handlers to send a typed message without returning a reply', () => {
    ws.error<{ response: string }>(({ error, connection }) => {
      connection.send(error.message);
      // @ts-expect-error TS2345
      connection.send(42);
    });
  });

  it('Should type broadcasts on close', () => {
    ws.close<{ response: { code: number } }>(
      ({ code, broadcast }) => {
        expectTypeOf(broadcast).parameter(0).toEqualTypeOf<{ code: number }>();
        broadcast({ code });
      },
      { match: { code: 1000 } }
    );
  });

  it('Should allow per-call message types when no response type is supplied', () => {
    ws.message(({ connection, broadcast }) => {
      connection.send<string>('hello');
      broadcast<number>(42);
      return { type: 'echo' };
    });
  });
});
