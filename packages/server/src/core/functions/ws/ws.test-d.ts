import { expectTypeOf, it } from 'vitest';

import type { Query, WsTransport } from '../../../index';

import { ws } from './ws';

it('Should type nested queries, Blob frames and handler-first WS factories', () => {
  const blob = new Blob(['hello']);
  expectTypeOf<WsTransport['send']>().toBeCallableWith(blob);
  ws.connection(
    ({ queries, connection, broadcast }) => {
      expectTypeOf(queries).toEqualTypeOf<Query>();
      connection.send(blob);
      broadcast(blob);
    },
    { match: { queries: { filter: { id: '1' } } } }
  );
  ws.message(() => blob, { match: { isBinary: true } });
  ws.close(({ reason }) => reason, { match: { code: 1000 } });
  ws.error(({ error }) => error.message);
  expectTypeOf<typeof ws.message>().parameter(0).toBeFunction();
});
