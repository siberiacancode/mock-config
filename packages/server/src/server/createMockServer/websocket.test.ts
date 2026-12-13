import { describe, expect, it, vi } from 'vitest';

import { graphql, mock, rest, ws } from '../../index';
import { createMockServer } from './createMockServer';

const request = new Request('http://localhost/chat?room=one&room=two', {
  headers: { cookie: 'token=abc' }
});

describe('createMockServer WebSocket events', () => {
  it('Should share handshake and connection state but create a new event for each dispatch', async () => {
    const incoming = vi.fn();
    const outgoing = vi.fn();
    const handler = vi.fn();
    const engine = createMockServer(
      mock({
        baseUrl: '/chat',
        interceptors: [ws.request.all(incoming), ws.response.all(outgoing)],
        configs: [
          ws.connection(
            (params) => {
              params.connection.context.name = 'Alice';
              handler(params);
              params.broadcast('joined');
            },
            { match: { cookies: { token: 'abc' } } }
          ),
          ws.message(handler),
          ws.error(handler),
          ws.close(handler)
        ]
      })
    );
    const send = vi.fn();
    const events = engine.handleConnection(request, { send, close: vi.fn() });
    const error = new Error('socket error');

    await events.onMessage('hello');
    await events.onError(error);
    await events.onClose(1000, 'done');

    expect(send.mock.calls).toEqual([['joined']]);
    expect(handler).toHaveBeenCalledTimes(4);

    const [[openParams], , [errorParams], [closeParams]] = handler.mock.calls;
    const { connection } = openParams;

    expect(connection).toMatchObject({
      id: 1,
      timestamp: expect.any(Number),
      context: { name: 'Alice' }
    });

    for (const [index, [params]] of handler.mock.calls.entries()) {
      const [requestParams] = incoming.mock.calls[index];
      const [, responseParams] = outgoing.mock.calls[index];

      expect(params.connection).toBe(connection);
      expect(params.request).toBe(request);
      expect(params.cookies).toEqual({ token: 'abc' });
      expect(params.queries).toEqual({ room: ['one', 'two'] });
      expect(params.event).toEqual({ id: index + 1, timestamp: expect.any(Number) });

      expect(requestParams.event).toBe(params.event);
      expect(responseParams).toMatchObject({
        connection,
        request,
        event: params.event
      });
    }

    const [, errorResponseParams] = outgoing.mock.calls[2];
    expect(errorParams.error).toBe(error);
    expect(errorResponseParams.error).toBe(error);
    expect(closeParams).toMatchObject({ code: 1000, reason: 'done' });
  });

  it('Should isolate clients and connection ids by engine, including REST and GraphQL broadcasts', async () => {
    const config = mock({
      configs: [
        ws.message(({ connection, broadcast }) => broadcast({ id: connection.id })),
        graphql.query('Notify', ({ broadcast }) => {
          broadcast('graphql');
          return Response.json({ data: { notify: true } });
        }),
        rest.get('/notify', ({ broadcast }) => {
          broadcast('update');
          return new Response();
        })
      ]
    });
    const firstEngine = createMockServer(config);
    const secondEngine = createMockServer(config);
    const observerSend = vi.fn();
    const senderSend = vi.fn();
    const otherEngineSend = vi.fn();

    firstEngine.handleConnection(request, { send: observerSend, close: vi.fn() });
    const sender = firstEngine.handleConnection(request, { send: senderSend, close: vi.fn() });
    const other = secondEngine.handleConnection(request, { send: otherEngineSend, close: vi.fn() });

    await sender.onMessage('hello');
    await firstEngine.handleRequest(new Request('http://localhost/notify'));
    await firstEngine.handleRequest(
      new Request('http://localhost/?query=query%20Notify%20%7Bnotify%7D')
    );
    await other.onMessage('hello');

    expect(observerSend.mock.calls).toEqual([['{"id":2}'], ['update'], ['graphql']]);
    expect(senderSend.mock.calls).toEqual(observerSend.mock.calls);
    expect(otherEngineSend.mock.calls).toEqual([['{"id":1}']]);
  });

  it('Should remove a closing client immediately while all events wait for open', async () => {
    const opened = Promise.withResolvers<void>();
    const calls: string[] = [];
    const engine = createMockServer(
      mock({
        configs: [
          ws.connection(async ({ broadcast }) => {
            await opened.promise;
            calls.push('open');
            broadcast('joined');
          }),
          ws.message(() => {
            calls.push('message');
          }),
          ws.error(() => {
            calls.push('error');
          }),
          ws.close(({ broadcast }) => {
            calls.push('close');
            broadcast('left');
          }),
          rest.get('/notify', ({ broadcast }) => {
            broadcast('update');
            return new Response();
          })
        ]
      })
    );
    const send = vi.fn();
    const events = engine.handleConnection(request, { send, close: vi.fn() });

    const pending = [
      events.onMessage('hello'),
      events.onError(new Error('socket error')),
      events.onClose(1000, '')
    ];
    await engine.handleRequest(new Request('http://localhost/notify'));
    expect(calls).toEqual([]);
    expect(send).not.toHaveBeenCalled();

    opened.resolve();
    await Promise.all(pending);
    expect(calls).toEqual(['open', 'message', 'error', 'close']);
    expect(send).not.toHaveBeenCalled();
  });

  it('Should handle messages after a rejected open', async () => {
    const onError = vi.fn();
    const engine = createMockServer(
      mock({
        configs: [
          ws.connection(async () => {
            throw new Error('connection failed');
          }),
          ws.error(onError),
          ws.message(({ raw }) => raw)
        ]
      })
    );
    const send = vi.fn();
    const events = engine.handleConnection(request, { send, close: vi.fn() });

    await events.onMessage('first');
    await events.onMessage('second');
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ error: new Error('connection failed') })
    );
    expect(send.mock.calls).toEqual([['first'], ['second']]);
  });

  it('Should serialize once, isolate transport failures and propagate serialization errors', async () => {
    const toJSON = vi.fn(() => 'hello');
    const engine = createMockServer(
      mock({
        configs: [
          ws.message(({ raw, broadcast }) => {
            broadcast(undefined);
            broadcast(raw === 'fail' ? 1n : { toJSON });
          })
        ]
      })
    );
    const broken = vi.fn(() => {
      throw new Error('broken');
    });
    const send = vi.fn();
    engine.handleConnection(request, { send: broken, close: vi.fn() });
    const events = engine.handleConnection(request, { send, close: vi.fn() });

    await events.onMessage('ok');
    expect(toJSON).toHaveBeenCalledTimes(1);
    expect(broken).toHaveBeenCalledTimes(1);
    expect(send.mock.calls).toEqual([['"hello"']]);
    await expect(events.onMessage('fail')).rejects.toThrow(TypeError);
  });

  it('Should send only the selected bytes and stop sending as soon as close starts', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const engine = createMockServer(
      mock({
        configs: [
          ws.message(({ connection, broadcast }) => {
            connection.send(undefined);
            connection.send('text');
            connection.send({ ok: true });
            connection.send(bytes.buffer);
            broadcast(new DataView(bytes.buffer, 1, 1));
            connection.close(4000, 'done');
            connection.send('late');
            broadcast('late');
            return 'late';
          })
        ]
      })
    );
    const send = vi.fn();
    const close = vi.fn();
    const events = engine.handleConnection(request, { send, close });

    await events.onMessage('go');
    expect(send.mock.calls).toStrictEqual([
      ['text'],
      ['{"ok":true}'],
      [bytes],
      [new Uint8Array([2])]
    ]);
    expect(close).toHaveBeenCalledWith(4000, 'done');
  });

  it('Should broadcast from request and response interceptors', async () => {
    const engine = createMockServer(
      mock({
        interceptors: [
          ws.request.message(({ broadcast }) => broadcast('before')),
          ws.response.message((data, { broadcast }) => {
            broadcast('after');
            return data;
          })
        ],
        configs: [ws.message(() => 'reply')]
      })
    );
    const send = vi.fn();
    const events = engine.handleConnection(request, { send, close: vi.fn() });
    await events.onMessage('hello');
    expect(send.mock.calls).toEqual([['before'], ['after'], ['reply']]);
  });

  it('Should ignore an error without a matching route', async () => {
    const engine = createMockServer(mock({ configs: [ws.message(() => 'reply')] }));
    const send = vi.fn();
    const events = engine.handleConnection(request, { send, close: vi.fn() });
    await events.onError(new Error('socket error'));
    expect(send).not.toHaveBeenCalled();
  });
});
