import type { AddressInfo } from 'node:net';

import { Buffer } from 'node:buffer';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';

import type { MockServerComponent, MockServerSettings } from '@/utils/types';

import { createMockServer, graphql, mock, regExp, rest, ws } from '../../index';
import { nodeAdapter } from './nodeAdapter';

const clients: WebSocket[] = [];
const servers: ReturnType<typeof nodeAdapter>[] = [];

const createServer = async (component: MockServerComponent, settings: MockServerSettings = {}) => {
  const server = nodeAdapter(createMockServer(mock(settings, component)));
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { port: (server.address() as AddressInfo).port };
};

const collectMessages = async (client: WebSocket, timeout = 100) => {
  const messages: unknown[] = [];
  client.on('message', (raw) => messages.push(JSON.parse(raw.toString())));
  await sleep(timeout);
  return messages;
};

const createClient = (
  url: string,
  { protocols = [], ...options }: WebSocket.ClientOptions & { protocols?: string[] } = {}
) => {
  const client = new WebSocket(url, protocols, options);
  clients.push(client);
  return client;
};

const connectClient = async (url: string, protocols?: string[]) => {
  const client = createClient(url, { protocols });
  await once(client, 'open');
  return client;
};

const closeClient = async (client: WebSocket) => {
  if (client.readyState === WebSocket.CLOSED) return;
  const closed = once(client, 'close');
  client.close();
  await closed;
};

afterEach(async () => {
  await Promise.all(clients.splice(0).map(closeClient));
  await Promise.all(servers.splice(0).map((server) => server[Symbol.asyncDispose]()));
});

describe('nodeAdapter: ws.connection', () => {
  describe('routing', () => {
    it('Should match route configuration by baseUrl', async () => {
      const { port } = await createServer({
        baseUrl: '/connection',
        configs: [ws.connection(() => ({ source: 'connection' }))]
      });
      const client = createClient(`ws://127.0.0.1:${port}/connection`);
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'connection'
      });
    });

    it('Should match route configuration by nested path under baseUrl', async () => {
      const { port } = await createServer({
        baseUrl: '/connection',
        configs: [ws.connection(() => ({ source: 'connection' }))]
      });
      const client = createClient(`ws://127.0.0.1:${port}/connection/nested`);
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'connection'
      });
    });
  });

  describe('content', () => {
    it('Should correctly use data function', async () => {
      const { port } = await createServer({
        configs: [
          ws.connection(({ request }) => ({
            url: request.url
          }))
        ]
      });
      const client = createClient(`ws://127.0.0.1:${port}/?room=public`);
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        url: `http://127.0.0.1:${port}/?room=public`
      });
    });

    it('Should send and delay from a connection data function', async () => {
      const { port } = await createServer({
        configs: [
          ws.connection(async ({ connection, setDelay }) => {
            connection.send({ source: 'manual' });
            await setDelay(50);

            return { source: 'returned' };
          })
        ]
      });
      const client = createClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client, 200);
      await once(client, 'open');

      expect(await messagesPromise).toStrictEqual([{ source: 'manual' }, { source: 'returned' }]);
    });
  });

  describe('interceptors', () => {
    it('Should call connection component interceptors', async () => {
      const componentRequestInterceptor = vi.fn();

      const { port } = await createServer({
        configs: [ws.connection(() => ({ source: 'connection' }))],
        interceptors: [ws.request.open(componentRequestInterceptor)]
      });
      const client = createClient(`ws://127.0.0.1:${port}/`);
      await once(client, 'message');

      expect(componentRequestInterceptor).toBeCalledTimes(1);
    });

    it('Should call connection server interceptors', async () => {
      const serverRequestInterceptor = vi.fn();

      const { port } = await createServer(
        {
          configs: [ws.connection(() => ({ source: 'connection' }))]
        },
        { interceptors: [ws.request.open(serverRequestInterceptor)] }
      );
      const client = createClient(`ws://127.0.0.1:${port}/`);
      await once(client, 'message');

      expect(serverRequestInterceptor).toBeCalledTimes(1);
    });
  });

  describe('match', () => {
    it('Should match the specified headers and query parameters even with extra parameters', async () => {
      const { port } = await createServer({
        configs: [
          ws.connection(() => ({ source: 'matched' }), {
            match: {
              headers: {
                key1: 'value1',
                key2: 'value2'
              },
              queries: { room: 'public' }
            }
          })
        ]
      });
      const client = createClient(`ws://127.0.0.1:${port}?room=public&extra=value`, {
        headers: {
          key1: 'value1',
          key2: 'value2'
        }
      });
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'matched'
      });
    });

    it('Should use only the most specific matching route', async () => {
      const { port } = await createServer({
        configs: [
          ws.connection(() => ({ source: 'any' })),
          ws.connection(() => ({ source: 'specific' }), { match: { queries: { room: 'public' } } })
        ]
      });
      const client = createClient(`ws://127.0.0.1:${port}?room=public`);
      const messagesPromise = collectMessages(client);
      await once(client, 'open');

      expect(await messagesPromise).toStrictEqual([{ source: 'specific' }]);
    });

    it('Should be case-insensitive for header keys', async () => {
      const { port } = await createServer({
        configs: [
          ws.connection(() => ({ source: 'matched' }), {
            match: {
              headers: {
                lowercase: 'lowercase',
                UPPERCASE: 'UPPERCASE'
              }
            }
          })
        ]
      });
      const client = createClient(`ws://127.0.0.1:${port}/`, {
        headers: {
          LowerCase: 'lowercase',
          upperCase: 'UPPERCASE'
        }
      });
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'matched'
      });
    });
  });
});

describe('nodeAdapter: ws.message', () => {
  describe('routing', () => {
    it('Should match route configuration by baseUrl', async () => {
      const { port } = await createServer({
        baseUrl: '/raw',
        configs: [ws.message(() => ({ source: 'raw' }))]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/raw`);

      client.send('hello');
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({ source: 'raw' });
    });
  });

  describe('content', () => {
    it('Should correctly use data function for message', async () => {
      const { port } = await createServer({
        configs: [ws.message(({ raw }) => ({ message: raw }))]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send('hello');
      const [response] = await once(client, 'message');
      expect(JSON.parse(response.toString())).toStrictEqual({
        message: 'hello'
      });
    });

    it('Should broadcast message to all connected clients', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(({ broadcast, raw }) => {
            broadcast({ message: raw });
          })
        ]
      });
      const firstClient = await connectClient(`ws://127.0.0.1:${port}/`);
      const secondClient = await connectClient(`ws://127.0.0.1:${port}/`);

      const firstMessage = once(firstClient, 'message');
      const secondMessage = once(secondClient, 'message');
      firstClient.send('hello');

      const [firstResponse] = await firstMessage;
      const [secondResponse] = await secondMessage;

      expect(JSON.parse(firstResponse.toString())).toStrictEqual({
        message: 'hello'
      });
      expect(JSON.parse(secondResponse.toString())).toStrictEqual({
        message: 'hello'
      });
    });
  });

  describe('context', () => {
    it('Should provide unique event id and increasing timestamp for each message', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(({ event }) => ({
            id: event.id,
            timestamp: event.timestamp
          }))
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client, 200);

      client.send('first');
      client.send('second');

      const [first, second] = (await messagesPromise) as { id: number; timestamp: number }[];
      expect(second.id).toBe(first.id + 1);
      expect(second.timestamp).toBeGreaterThanOrEqual(first.timestamp);
    });

    it('Should not overwrite event context of a delayed message by a following one', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(async ({ event, setDelay }) => {
            await setDelay(50);
            return { id: event.id };
          })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client, 300);

      client.send('first');
      client.send('second');

      const ids = ((await messagesPromise) as { id: number }[]).map(({ id }) => id);
      expect(new Set(ids).size).toBe(2);
    });

    it('Should keep arbitrary context per connection', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(({ raw, connection }) => {
            connection.context.room = raw;
            return { room: connection.context.room, keys: Object.keys(connection.context) };
          })
        ]
      });
      const firstClient = await connectClient(`ws://127.0.0.1:${port}/`);
      const secondClient = await connectClient(`ws://127.0.0.1:${port}/`);

      firstClient.send('public');
      const [firstResponse] = await once(firstClient, 'message');
      secondClient.send('private');
      const [secondResponse] = await once(secondClient, 'message');

      expect(JSON.parse(firstResponse.toString())).toStrictEqual({
        room: 'public',
        keys: ['room']
      });
      expect(JSON.parse(secondResponse.toString())).toStrictEqual({
        room: 'private',
        keys: ['room']
      });
    });

    it('Should provide the same event context to interceptors and route handler', async () => {
      const requestInterceptor = vi.fn();
      const responseInterceptor = vi.fn((data) => data);

      const { port } = await createServer({
        configs: [ws.message(({ event }) => ({ id: event.id }))],
        interceptors: [
          ws.request.message(requestInterceptor),
          ws.response.message(responseInterceptor)
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send('hello');
      const [response] = await once(client, 'message');

      const { id } = JSON.parse(response.toString());
      expect(requestInterceptor.mock.calls[0][0].event).toMatchObject({ id });
      expect(responseInterceptor).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ event: expect.objectContaining({ id }) })
      );
      expect(typeof requestInterceptor.mock.calls[0][0].event.timestamp).toBe('number');
    });

    it('Should provide connection scoped context', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(({ connection }) => ({
            connectionId: connection.id,
            hasTimestamp: typeof connection.timestamp === 'number'
          }))
        ]
      });
      const firstClient = await connectClient(`ws://127.0.0.1:${port}/`);
      const secondClient = await connectClient(`ws://127.0.0.1:${port}/`);

      firstClient.send('hello');
      const [firstResponse] = await once(firstClient, 'message');
      secondClient.send('hello');
      const [secondResponse] = await once(secondClient, 'message');

      expect(JSON.parse(firstResponse.toString())).toStrictEqual({
        connectionId: 1,
        hasTimestamp: true
      });
      expect(JSON.parse(secondResponse.toString())).toStrictEqual({
        connectionId: 2,
        hasTimestamp: true
      });
    });
  });

  describe('interceptors', () => {
    it('Should call raw interceptors for a plain message', async () => {
      const rawInterceptor = vi.fn();

      const { port } = await createServer(
        {
          configs: [ws.message(() => ({ source: 'raw' }))]
        },
        { interceptors: [ws.request.raw(rawInterceptor)] }
      );
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send('ping');
      await once(client, 'message');

      expect(rawInterceptor).toBeCalledTimes(1);
    });

    it('Should call component interceptors in order: request -> response', async () => {
      const componentRequestInterceptor = vi.fn();
      const componentResponseInterceptor = vi.fn((data) => ({
        ...(data as Record<string, unknown>),
        intercepted: true
      }));

      const { port } = await createServer({
        configs: [ws.message(() => ({ source: 'raw' }))],
        interceptors: [
          ws.request.message(componentRequestInterceptor),
          ws.response.message(componentResponseInterceptor)
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send('hello');
      const [response] = await once(client, 'message');

      expect(componentRequestInterceptor).toBeCalledTimes(1);
      expect(componentResponseInterceptor).toBeCalledTimes(1);
      expect(componentRequestInterceptor.mock.invocationCallOrder[0]).toBeLessThan(
        componentResponseInterceptor.mock.invocationCallOrder[0]
      );
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'raw',
        intercepted: true
      });
    });

    it('Should provide frame to component interceptors', async () => {
      const componentRequestInterceptor = vi.fn();
      const componentResponseInterceptor = vi.fn((data) => data);

      const { port } = await createServer({
        configs: [ws.message(() => ({ source: 'raw' }))],
        interceptors: [
          ws.request.message(componentRequestInterceptor),
          ws.response.message(componentResponseInterceptor)
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(JSON.stringify({ event: 'ping' }));
      await once(client, 'message');

      const frame = {
        isBinary: false,
        raw: '{"event":"ping"}'
      };
      expect(componentRequestInterceptor).toHaveBeenCalledWith(expect.objectContaining({ frame }));
      expect(componentResponseInterceptor).toHaveBeenCalledWith(
        { source: 'raw' },
        expect.objectContaining({ frame })
      );
    });
  });

  describe('match', () => {
    it('Should match the raw message with a predicate', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(() => ({ source: 'ping' }), {
            match: { raw: (raw) => raw.toString().includes('"event":"ping"') }
          })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(JSON.stringify({ event: 'ping' }));
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({ source: 'ping' });
    });

    it('Should skip the route when the raw message fails the predicate', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(() => ({ source: 'ping' }), {
            match: { raw: (raw) => raw.toString().includes('"event":"ping"') }
          })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client);

      client.send(JSON.stringify({ event: 'pong' }));

      expect(await messagesPromise).toStrictEqual([]);
    });

    it('Should match the isBinary flag', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(() => ({ source: 'binary' }), { match: { isBinary: true } }),
          ws.message(() => ({ source: 'text' }), { match: { isBinary: false } })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(Buffer.from(JSON.stringify({ event: 'ping' })));
      const [binaryResponse] = await once(client, 'message');
      expect(JSON.parse(binaryResponse.toString())).toStrictEqual({
        source: 'binary'
      });

      client.send(JSON.stringify({ event: 'ping' }));
      const [textResponse] = await once(client, 'message');
      expect(JSON.parse(textResponse.toString())).toStrictEqual({
        source: 'text'
      });
    });

    it('Should use only the most specific matching route', async () => {
      const { port } = await createServer({
        configs: [
          ws.message(() => ({ source: 'any' })),
          ws.message(() => ({ source: 'specific' }), {
            match: { raw: (raw) => raw.toString().includes('"event":"ping"') }
          })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client);

      client.send(JSON.stringify({ event: 'ping' }));

      expect(await messagesPromise).toStrictEqual([{ source: 'specific' }]);
    });
  });

  describe('settings', () => {
    it('Should delay raw response by route setting', async () => {
      const delay = 100;
      const { port } = await createServer({
        configs: [ws.message(({ raw }) => ({ message: raw }), { delay })]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const startTime = performance.now();
      client.send('hello');
      const [response] = await once(client, 'message');
      const endTime = performance.now();

      expect(Math.ceil(endTime - startTime)).toBeGreaterThanOrEqual(delay);
      expect(JSON.parse(response.toString())).toStrictEqual({
        message: 'hello'
      });
    });
  });
});

describe('nodeAdapter: ws.close', () => {
  describe('content', () => {
    it('Should broadcast the close code and reason to the remaining client', async () => {
      const { port } = await createServer({
        configs: [ws.close(({ code, reason, broadcast }) => broadcast({ code, reason }))]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      client.close(4000, 'user left');

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({
        code: 4000,
        reason: 'user left'
      });
    });
  });

  describe('match', () => {
    it('Should match the close code', async () => {
      const { port } = await createServer({
        configs: [
          ws.close(({ broadcast }) => broadcast({ source: 'matched' }), { match: { code: 4000 } })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      client.close(4000, 'user left');

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'matched'
      });
    });

    it('Should skip a route with a different close code', async () => {
      const { port } = await createServer({
        configs: [
          ws.close(({ broadcast }) => broadcast({ source: 'matched' }), { match: { code: 4001 } })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(observer);
      client.close(4000, 'user left');

      expect(await messagesPromise).toStrictEqual([]);
    });

    it('Should match the close reason', async () => {
      const { port } = await createServer({
        configs: [
          ws.close(({ broadcast }) => broadcast({ source: 'matched' }), {
            match: { reason: 'user left' }
          })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      client.close(4000, 'user left');

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({
        source: 'matched'
      });
    });

    it('Should use only the most specific matching route', async () => {
      const { port } = await createServer({
        configs: [
          ws.close(({ broadcast }) => broadcast({ source: 'any' })),
          ws.close(({ broadcast }) => broadcast({ source: 'specific' }), { match: { code: 4000 } })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(observer);
      client.close(4000, 'user left');

      expect(await messagesPromise).toStrictEqual([{ source: 'specific' }]);
    });
  });

  describe('interceptors', () => {
    it('Should provide code and reason to component interceptors', async () => {
      const componentRequestInterceptor = vi.fn();
      const componentResponseInterceptor = vi.fn((data) => data);

      const { port } = await createServer({
        configs: [
          ws.close(({ broadcast }) => {
            broadcast({ source: 'close' });
            return { source: 'close' };
          })
        ],
        interceptors: [
          ws.request.close(componentRequestInterceptor),
          ws.response.close(componentResponseInterceptor)
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      client.close(4000, 'user left');
      await promise;

      expect(componentRequestInterceptor).toHaveBeenCalledWith(
        expect.objectContaining({ code: 4000, reason: 'user left' })
      );
      expect(componentResponseInterceptor).toHaveBeenCalledWith(
        { source: 'close' },
        expect.objectContaining({ code: 4000, reason: 'user left' })
      );
    });
  });
});

describe('nodeAdapter: ws.error', () => {
  const sendInvalidUtf8TextFrame = (client: WebSocket) => {
    client.on('error', () => {});
    client.send(Buffer.from([255, 254, 253]), { binary: false });
  };

  describe('content', () => {
    it('Should broadcast the error message to the remaining client', async () => {
      const { port } = await createServer({
        configs: [ws.error(({ error, broadcast }) => broadcast({ message: error.message }))]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      sendInvalidUtf8TextFrame(client);

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({
        message: 'Invalid WebSocket frame: invalid UTF-8 sequence'
      });
    });
  });

  describe('match', () => {
    it('Should match route configuration by error message', async () => {
      const { port } = await createServer({
        configs: [
          ws.error(({ broadcast }) => broadcast({ source: 'unmatched' }), {
            match: { message: 'some other error' }
          }),
          ws.error(({ broadcast }) => broadcast({ source: 'matched' }), {
            match: { message: 'Invalid WebSocket frame: invalid UTF-8 sequence' }
          })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      sendInvalidUtf8TextFrame(client);

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({ source: 'matched' });
    });

    it('Should match route configuration by error code', async () => {
      const { port } = await createServer({
        configs: [
          ws.error(({ broadcast }) => broadcast({ source: 'unmatched' }), {
            match: { code: 'ECONNRESET' }
          }),
          ws.error(({ broadcast }) => broadcast({ source: 'matched' }), {
            match: { code: 'WS_ERR_INVALID_UTF8' }
          })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      sendInvalidUtf8TextFrame(client);

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({ source: 'matched' });
    });

    it('Should match route configuration by error message comparator', async () => {
      const { port } = await createServer({
        configs: [
          ws.error(({ broadcast }) => broadcast({ source: 'matched' }), {
            match: { message: regExp(/invalid UTF-8/) }
          })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      sendInvalidUtf8TextFrame(client);

      const [response] = await promise;
      expect(JSON.parse(response.toString())).toStrictEqual({ source: 'matched' });
    });

    it('Should skip the broadcast when no route matches the error', async () => {
      const { port } = await createServer({
        configs: [
          ws.error(({ broadcast }) => broadcast({ source: 'unmatched' }), {
            match: { message: 'some other error' }
          })
        ]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(observer, 200);
      sendInvalidUtf8TextFrame(client);

      expect(await messagesPromise).toStrictEqual([]);
    });
  });

  describe('interceptors', () => {
    it('Should provide error to component interceptors', async () => {
      const componentRequestInterceptor = vi.fn();

      const { port } = await createServer({
        configs: [ws.error(({ broadcast }) => broadcast({ source: 'error' }))],
        interceptors: [ws.request.error(componentRequestInterceptor)]
      });
      const observer = await connectClient(`ws://127.0.0.1:${port}/`);
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const promise = once(observer, 'message');
      sendInvalidUtf8TextFrame(client);
      await promise;

      expect(componentRequestInterceptor).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.any(Error) })
      );
    });
  });
});

describe('nodeAdapter: event order', () => {
  it('Should reply to a message only after a delayed connection handler', async () => {
    const { port } = await createServer({
      configs: [
        ws.connection(async ({ setDelay }) => {
          await setDelay(100);
          return { source: 'connection' };
        }),
        ws.message(() => ({ source: 'message' }))
      ]
    });
    const client = await connectClient(`ws://127.0.0.1:${port}/`);
    const messagesPromise = collectMessages(client, 300);

    client.send('ping');

    expect(await messagesPromise).toStrictEqual([{ source: 'connection' }, { source: 'message' }]);
  });

  it('Should handle close only after a delayed connection handler', async () => {
    let connectionCount = 0;
    const { port } = await createServer({
      configs: [
        ws.connection(async ({ broadcast, setDelay }) => {
          connectionCount += 1;
          if (connectionCount === 1) return;

          await setDelay(100);
          broadcast({ source: 'joined' });
        }),
        ws.close(({ broadcast }) => broadcast({ source: 'left' }))
      ]
    });
    const observer = await connectClient(`ws://127.0.0.1:${port}/`);
    const messagesPromise = collectMessages(observer, 300);

    const client = await connectClient(`ws://127.0.0.1:${port}/`);
    client.close();

    expect(await messagesPromise).toStrictEqual([{ source: 'joined' }, { source: 'left' }]);
  });
});

describe('nodeAdapter: WebSocket transport', () => {
  it('Should exchange text and binary frames and close with a code and reason', async () => {
    const received = vi.fn();
    const { port } = await createServer({
      configs: [
        ws.message(({ connection, raw, isBinary }) => {
          received(raw, isBinary);
          if (raw === 'bye') return connection.close(4001, 'done');
          connection.send(raw);
        })
      ]
    });
    const client = await connectClient(`ws://127.0.0.1:${port}/`);

    const text = once(client, 'message');
    client.send('hello');
    expect(await text).toEqual([Buffer.from('hello'), false]);
    expect(received).toHaveBeenCalledWith('hello', false);

    const binary = once(client, 'message');
    const bytes = new Uint8Array([0, 255, 254]);
    client.send(bytes);
    expect(await binary).toEqual([Buffer.from(bytes), true]);
    expect(received).toHaveBeenCalledWith(bytes, true);
    expect(received.mock.calls[1][0].constructor).toBe(Uint8Array);

    const closed = once(client, 'close');
    client.send('bye');
    expect(await closed).toEqual([4001, Buffer.from('done')]);
  });

  it('Should broadcast from a REST handler to both clients', async () => {
    const { port } = await createServer({
      configs: [
        ws.connection(() => undefined),
        rest.post('/notify', ({ broadcast }) => {
          broadcast('update');
          return new Response(null, { status: 204 });
        })
      ]
    });
    const first = await connectClient(`ws://127.0.0.1:${port}/`);
    const second = await connectClient(`ws://127.0.0.1:${port}/`);
    const messages = Promise.all([once(first, 'message'), once(second, 'message')]);

    const response = await fetch(`http://127.0.0.1:${port}/notify`, { method: 'POST' });

    expect(response.status).toBe(204);
    expect(await messages).toEqual([
      [Buffer.from('update'), false],
      [Buffer.from('update'), false]
    ]);
  });
});

describe('nodeAdapter: WebSocket negotiation', () => {
  const protocol = 'graphql-transport-ws';
  const subscription = graphql.subscription('Users', { data: { users: [] } });
  const echo = ws.message(({ raw }) => raw);

  it.each([
    { configs: [rest.get('/', 'ok')], path: '/api', protocols: [] },
    { configs: [echo], path: '/api-other', protocols: [] },
    { configs: [echo], path: '/api', protocols: [protocol] },
    { configs: [subscription], path: '/api/child', protocols: [protocol] }
  ])(
    'Should reject the upgrade on $path with $protocols before opening',
    async ({ configs, path, protocols }) => {
      const { port } = await createServer({ baseUrl: '/api', configs });
      const client = createClient(`ws://127.0.0.1:${port}${path}`, { protocols });
      const opened = vi.fn();
      client.on('open', opened);
      const [error] = await once(client, 'error');
      expect(error.message).toMatch(/Unexpected server response: 404/);
      expect(opened).not.toHaveBeenCalled();
    }
  );

  it('Should open and close with 4406 when subscriptions require a subprotocol', async () => {
    const { port } = await createServer({ configs: [subscription] });
    const client = createClient(`ws://127.0.0.1:${port}/`);
    const opened = once(client, 'open');
    const closed = once(client, 'close');
    await opened;
    expect((await closed)[0]).toBe(4406);
  });

  it('Should use the negotiated protocol when the first offer is unsupported', async () => {
    const { port } = await createServer({ configs: [echo] });
    const client = await connectClient(`ws://127.0.0.1:${port}/`, [protocol, 'chat']);
    expect(client.protocol).toBe('chat');
    client.send('hello');
    expect(await once(client, 'message')).toEqual([Buffer.from('hello'), false]);
  });

  it('Should keep raw ping messages and HTTP broadcasts separate from GraphQL on the same path', async () => {
    const { port } = await createServer({
      baseUrl: '/shared',
      configs: [
        echo,
        subscription,
        rest.get('/', ({ broadcast }) => {
          broadcast('REST');
          return new Response();
        }),
        graphql.query('Users', ({ broadcast }) => {
          broadcast('GraphQL');
          return Response.json({ data: { users: [] } });
        })
      ]
    });
    const url = `127.0.0.1:${port}/shared`;
    const ordinary = await connectClient(`ws://${url}`);
    const subscriber = await connectClient(`ws://${url}`, [protocol]);
    const messages: string[] = [];
    subscriber.on('message', (data) => messages.push(data.toString()));

    const ping = JSON.stringify({ type: 'ping' });
    ordinary.send(ping);
    expect(await once(ordinary, 'message')).toEqual([Buffer.from(ping), false]);

    const query = new URLSearchParams({ query: 'query Users { users }' });
    for (const [path, message] of [
      ['', 'REST'],
      [`?${query}`, 'GraphQL']
    ]) {
      const received = once(ordinary, 'message');
      const response = await fetch(`http://${url}${path}`);
      expect(response.status).toBe(200);
      expect(await received).toEqual([Buffer.from(message), false]);
    }

    subscriber.send(ping);
    await once(subscriber, 'message');
    expect(messages).toEqual([JSON.stringify({ type: 'pong' })]);
  });

  it.each(['return', 'send', 'broadcast'])(
    'Should preserve Blob bytes and message order through %s',
    async (mode) => {
      const bytes = new Uint8Array([0, 255, 42]);
      const { port } = await createServer({
        configs: [
          ws.message(({ raw, connection, broadcast }) => {
            if (raw === 'next') return 'next';
            const blob = new Blob([bytes]);
            if (mode === 'return') return blob;
            if (mode === 'broadcast') broadcast(blob);
            else connection.send(blob);
            return 'next';
          })
        ]
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const frames: unknown[] = [];
      client.on('message', (data, binary) => frames.push([data, binary]));
      client.send('start');
      if (mode === 'return') client.send('next');
      await expect
        .poll(() => frames)
        .toEqual([
          [Buffer.from(bytes), true],
          [Buffer.from('next'), false]
        ]);
    }
  );
});
