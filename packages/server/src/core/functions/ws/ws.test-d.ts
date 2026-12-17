import { describe, expectTypeOf, it } from 'vitest';

import type { WsFrame, WsFrameBinary } from '@/utils/types';

import { equals } from '../../entities';
import { ws } from './ws';

type ServerMessage = { type: 'connected' } | { type: 'echo'; payload: string };

describe('ws types', () => {
  it('Should return the specific request type for each event', () => {
    expectTypeOf(ws.connection(() => {}).type).toEqualTypeOf<'connection'>();
    expectTypeOf(ws.message(() => {}).type).toEqualTypeOf<'message'>();
    expectTypeOf(ws.error(() => {}).type).toEqualTypeOf<'error'>();
    expectTypeOf(ws.close(() => {}).type).toEqualTypeOf<'close'>();
  });

  it('Should type connection replies and outgoing messages', () => {
    ws.connection<{ response: ServerMessage }>(({ connection, broadcast }) => {
      expectTypeOf(connection.send).parameter(0).toEqualTypeOf<ServerMessage>();
      expectTypeOf(broadcast).parameter(0).toEqualTypeOf<ServerMessage>();
      return { type: 'connected' };
    });

    // @ts-expect-error ServerMessage only allows 'connected' and 'echo'
    ws.connection<{ response: ServerMessage }>(() => ({ type: 'unknown' }));
  });

  it('Should preserve literal replies for handlers without parameters with or without options', () => {
    ws.message<{ response: ServerMessage }>(() => ({ type: 'connected' }));
    ws.message<{ response: ServerMessage }>(async () => ({ type: 'echo', payload: 'binary' }), {
      match: { isBinary: true }
    });
  });

  it('Should narrow text frames and type async replies when matching isBinary false', () => {
    ws.message<{ response: ServerMessage }>(
      async ({ raw, isBinary, connection, broadcast }) => {
        expectTypeOf(isBinary).toEqualTypeOf<false>();
        expectTypeOf(raw).toEqualTypeOf<string>();
        connection.send({ type: 'connected' });
        // @ts-expect-error echo payloads must be strings
        broadcast({ type: 'echo', payload: 1 });
        return { type: 'echo', payload: raw };
      },
      { match: { isBinary: false, raw: (raw) => raw.startsWith('echo:') }, delay: 5 }
    );

    // @ts-expect-error echo replies require a payload
    ws.message<{ response: ServerMessage }>(async () => ({ type: 'echo' }));
  });

  it('Should narrow binary frames and allow binary replies', () => {
    ws.message<{ response: Uint8Array }>(
      ({ raw, isBinary, connection }) => {
        expectTypeOf(isBinary).toEqualTypeOf<true>();
        expectTypeOf(raw).toEqualTypeOf<WsFrameBinary['raw']>();
        connection.send(new Uint8Array([1, 2]));
        return raw;
      },
      { match: { isBinary: true, raw: (raw) => raw.byteLength > 0 } }
    );
  });

  it('Should infer the frame type without a response generic', () => {
    ws.message(({ raw }) => raw.toUpperCase(), { match: { isBinary: false } });
  });

  it('Should keep both frame types with a comparator or without a match', () => {
    ws.message(
      ({ raw }) => {
        expectTypeOf(raw).toEqualTypeOf<WsFrame['raw']>();
      },
      {
        match: {
          isBinary: equals(false),
          raw: (raw) => {
            expectTypeOf(raw).toEqualTypeOf<WsFrame['raw']>();
            return true;
          }
        }
      }
    );

    ws.message(({ raw, isBinary }) => {
      expectTypeOf(raw).toEqualTypeOf<WsFrame['raw']>();
      if (!isBinary) expectTypeOf(raw).toEqualTypeOf<string>();
    });
  });

  it('Should check both send methods against the response union without requiring a reply', () => {
    ws.message<{ response: ServerMessage }>(async ({ connection, broadcast, setDelay }) => {
      await setDelay(10);
      connection.send({ type: 'connected' });
      broadcast({ type: 'echo', payload: 'hello' });
      // @ts-expect-error connected messages cannot include extra fields
      connection.send({ type: 'connected', extra: 1 });
      // @ts-expect-error echo messages cannot include extra fields
      broadcast({ type: 'echo', payload: 'hello', extra: 1 });
      // @ts-expect-error send cannot override the declared response type
      connection.send<number>(42);
    });
  });

  it('Should apply an optional response field to sends, broadcasts and replies', () => {
    ws.message<{ response?: string }>(({ connection, broadcast }) => {
      connection.send('hello');
      // @ts-expect-error an optional string response still excludes numbers
      connection.send(42);
      // @ts-expect-error broadcast must respect the optional string response
      broadcast(42);
      return 'hello';
    });
    // @ts-expect-error an optional string response cannot be a number
    ws.message<{ response?: string }>(() => 42);
  });

  it('Should allow error handlers to send a typed message without returning a reply', () => {
    ws.error<{ response: string }>(({ error, connection }) => {
      connection.send(error.message);
      // @ts-expect-error this error handler can only send strings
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

  it('Should keep per-call message types when no response type is supplied', () => {
    ws.message(({ connection, broadcast }) => {
      connection.send<string>('hello');
      broadcast<number>(42);
      return { type: 'echo' };
    });
  });

  it('Should reject invalid close and error replies', () => {
    // @ts-expect-error close replies must match the declared string type
    ws.close<{ response: string }>(() => 42);
    // @ts-expect-error async error replies must resolve to the declared string type
    ws.error<{ response: string }>(async () => 42);
  });
});
