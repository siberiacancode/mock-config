import type { AddressInfo } from 'node:net';

import { once } from 'node:events';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';

import type { MockServerComponent } from '@/utils/types';

import { createMockServer, graphql, mock } from '../../index';
import { nodeAdapter } from './nodeAdapter';

const clients: WebSocket[] = [];
const servers: ReturnType<typeof nodeAdapter>[] = [];

const connect = async (component: MockServerComponent) => {
  const server = nodeAdapter(
    createMockServer(mock({ baseUrl: '/api' }, { ...component, baseUrl: '/graphql' }))
  );
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const { port } = server.address() as AddressInfo;
  const client = new WebSocket(
    `ws://127.0.0.1:${port}/api/graphql/?room=one&room=two`,
    'graphql-transport-ws',
    {
      headers: { cookie: 'token=abc' }
    }
  );
  clients.push(client);
  await once(client, 'open');

  expect(client.protocol).toBe('graphql-transport-ws');
  client.send(JSON.stringify({ type: 'connection_init' }));
  const [ack] = await once(client, 'message');
  expect(JSON.parse(ack.toString())).toStrictEqual({ type: 'connection_ack' });
  return client;
};

afterEach(async () => {
  for (const client of clients.splice(0)) client.terminate();
  await Promise.all(servers.splice(0).map((server) => server[Symbol.asyncDispose]()));
});

describe('nodeAdapter: graphql-transport-ws', () => {
  it('Should select the named operation and most specific variables and intercept each update in order', async () => {
    const client = await connect({
      configs: [
        graphql.subscription('Second', { data: { source: 'fallback' } }),
        graphql.subscription(
          'Second',
          ({ next, complete, variables, connection, queries, cookies }) => {
            next({ data: { room: variables.room, token: cookies.token } });
            next({ data: { rooms: queries.room, id: connection.id } });
            complete();
            next({ data: { ignored: true } });
          },
          { match: { variables: { room: 'one' } } }
        )
      ],
      interceptors: [
        graphql.request.subscription(({ connection }) => {
          connection.context.count = 0;
        }),
        graphql.response.subscription(async (payload, { connection, setDelay }) => {
          const count = ++connection.context.count;
          if (count === 1) await setDelay(20);
          return { ...payload, extensions: { count } };
        })
      ]
    });
    const messages: unknown[] = [];
    client.on('message', (raw) => messages.push(JSON.parse(raw.toString())));

    client.send(
      JSON.stringify({
        id: '1',
        type: 'subscribe',
        payload: {
          query: 'subscription First { users } subscription Second { messages }',
          operationName: 'Second',
          variables: { room: 'one' }
        }
      })
    );

    await expect
      .poll(() => messages)
      .toStrictEqual([
        {
          id: '1',
          type: 'next',
          payload: { data: { room: 'one', token: 'abc' }, extensions: { count: 1 } }
        },
        {
          id: '1',
          type: 'next',
          payload: { data: { rooms: ['one', 'two'], id: 1 }, extensions: { count: 2 } }
        },
        { id: '1', type: 'complete' }
      ]);
  });

  it('Should stop a live subscription when the client sends complete', async () => {
    let push: () => void;
    const client = await connect({
      configs: [
        graphql.subscription('Users', ({ next, complete }) => {
          push = () => {
            next({ data: { ignored: true } });
            complete();
          };
          next({ data: { users: [] } });
        })
      ]
    });
    const messages: unknown[] = [];
    client.on('message', (raw) => messages.push(JSON.parse(raw.toString())));
    client.send(
      JSON.stringify({
        id: '1',
        type: 'subscribe',
        payload: { query: 'subscription Users { users }' }
      })
    );
    await once(client, 'message');

    client.send(JSON.stringify({ type: 'complete', id: '1' }));
    client.send(JSON.stringify({ type: 'pong' }));
    client.send(JSON.stringify({ type: 'ping' }));
    await once(client, 'message');
    push!();
    client.send(JSON.stringify({ type: 'ping' }));
    await once(client, 'message');

    expect(messages).toStrictEqual([
      { id: '1', type: 'next', payload: { data: { users: [] } } },
      { type: 'pong' },
      { type: 'pong' }
    ]);
  });
});
