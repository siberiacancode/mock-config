import { describe, expect, it, vi } from 'vitest';

import type { GraphqlTransportWsParams, MockServerConfig } from '@/utils/types';

import { exists, graphql, haveEntries, mock, ws } from '../../index';
import { createMockServer } from './createMockServer';

const request = new Request('http://localhost/graphql', {
  headers: { 'sec-websocket-protocol': 'graphql-transport-ws' }
});
const connect = (config: MockServerConfig, handshake = request) => {
  const messages: unknown[] = [];
  const events = createMockServer(config).handleConnection(handshake, {
    send: (message) => messages.push(JSON.parse(String(message))),
    close: vi.fn()
  });
  return { ...events, messages };
};

const subscribe = (query: string, variables?: object, operationName?: string) =>
  JSON.stringify({ type: 'subscribe', id: '1', payload: { query, variables, operationName } });

describe('createMockServer GraphQL subscriptions', () => {
  it.each([
    { identifier: 'subscription Users { users { id } }', operationName: undefined },
    { identifier: /^subscription Users\{users\{id\}\}$/, operationName: undefined },
    { identifier: 'Users', operationName: 'Users' },
    { identifier: /^Users$/, operationName: 'Users' },
    { identifier: 'users', operationName: undefined },
    { identifier: /^users$/, operationName: undefined }
  ])(
    'Should match $identifier against a single subscription',
    async ({ identifier, operationName }) => {
      const { onMessage, messages } = connect(
        mock({
          baseUrl: '/graphql',
          configs: [graphql.subscription(identifier, { data: { users: [] } })]
        })
      );

      await onMessage(subscribe('subscription  Users {\n users { id }\n }', {}, operationName));

      expect(messages).toStrictEqual([{ type: 'next', id: '1', payload: { data: { users: [] } } }]);
    }
  );

  it('Should match exists() only when variables are provided', async () => {
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        configs: [
          graphql.subscription('Users', ({ variables }) => ({ data: { variables } })),
          graphql.subscription(
            'Users',
            { data: { provided: true } },
            { match: { variables: exists() } }
          )
        ]
      })
    );

    await onMessage(subscribe('subscription Users { users }'));
    await onMessage(subscribe('subscription Users { users }', {}));

    expect(messages).toStrictEqual([
      { type: 'next', id: '1', payload: { data: { variables: {} } } },
      { type: 'next', id: '1', payload: { data: { provided: true } } }
    ]);
  });

  it('Should use the selected field, variables comparator and connection parameters', async () => {
    const handler = vi.fn();
    const raw = subscribe(
      'subscription First { users } subscription Second { messages }',
      { room: 'one', page: 1 },
      'Second'
    );
    const { onMessage } = connect(
      mock({
        baseUrl: '/graphql',
        configs: [
          graphql.subscription('messages', handler, {
            match: { variables: haveEntries({ room: 'one' }) }
          })
        ]
      })
    );

    await onMessage(raw);

    expect(handler).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        request,
        raw,
        operationName: 'Second',
        eventName: 'messages',
        variables: { room: 'one', page: 1 },
        connection: expect.objectContaining({ send: expect.any(Function) })
      })
    );
  });

  it('Should ignore invalid or ambiguous operations, mismatched paths and nonmatching variables', async () => {
    const { onMessage, messages } = connect(
      mock(
        {
          baseUrl: '/graphql',
          configs: [
            graphql.subscription('Users', { data: {} }, { match: { variables: { room: 'one' } } })
          ]
        },
        { baseUrl: '/other', configs: [graphql.subscription('Users', { data: {} })] }
      )
    );

    await onMessage(subscribe('subscription Users { users }', { room: 'one' }, 'AnotherName'));
    await onMessage(subscribe('subscription {', { room: 'one' }));
    await onMessage(subscribe('query Users { users }', { room: 'one' }));
    await onMessage(
      subscribe('subscription Users { users } subscription Others { others }', { room: 'one' })
    );
    await onMessage(subscribe('subscription Users { users }'));
    await onMessage(subscribe('subscription Users { users }', { room: 'one', page: 1 }));

    expect(messages).toStrictEqual([]);
  });

  it('Should intercept a subscription once per level and skip raw routes and interceptors', async () => {
    const all = vi.fn();
    const message = vi.fn();
    const component = vi.fn();
    const raw = vi.fn();
    const { onMessage, messages } = connect(
      mock(
        {
          interceptors: [ws.request.all(all), ws.request.message(message), ws.request.raw(raw)]
        },
        {
          baseUrl: '/graphql',
          interceptors: [ws.request.message(component), ws.request.raw(raw)],
          configs: [ws.message(raw), graphql.subscription('Users', () => ({ data: { users: [] } }))]
        }
      )
    );

    await onMessage(subscribe('subscription Users { users }'));

    expect(all).toHaveBeenCalledTimes(2);
    expect(message).toHaveBeenCalledTimes(1);
    expect(component).toHaveBeenCalledTimes(1);
    expect(raw).not.toHaveBeenCalled();
    expect(messages).toStrictEqual([{ id: '1', type: 'next', payload: { data: { users: [] } } }]);
  });

  it('Should pass protocol-shaped JSON to ordinary WebSocket routes outside subscription paths', async () => {
    const { onMessage, messages } = connect(
      mock(
        {
          configs: [ws.message(() => ({ raw: true }))]
        },
        { baseUrl: '/other', configs: [graphql.subscription('Users', { data: {} })] }
      ),
      new Request(request.url)
    );

    await onMessage(JSON.stringify({ type: 'ping' }));

    expect(messages).toStrictEqual([{ raw: true }]);
  });

  it.each([
    { protocol: 'graphql-transport-ws', rawCalls: 0 },
    { protocol: 'chat', rawCalls: 3 },
    { protocol: undefined, rawCalls: 3 }
  ])(
    'Should route unrecognized messages with protocol $protocol',
    async ({ protocol, rawCalls }) => {
      const raw = vi.fn();
      const handler = vi.fn();
      const { onMessage } = connect(
        mock({
          baseUrl: '/graphql',
          interceptors: [ws.request.raw(raw)],
          configs: [ws.message(handler), graphql.subscription('Users', { data: {} })]
        }),
        new Request(request, { headers: protocol ? { 'sec-websocket-protocol': protocol } : {} })
      );

      await onMessage('hello');
      await onMessage(JSON.stringify({ type: 'unknown' }));
      await onMessage(JSON.stringify({ type: 'subscribe', id: '1' }));

      expect(raw).toHaveBeenCalledTimes(rawCalls);
      expect(handler).toHaveBeenCalledTimes(rawCalls);
    }
  );

  it('Should skip a queued subscription when the client closes during open', async () => {
    const opened = Promise.withResolvers<void>();
    const handler = vi.fn();
    const { onMessage, onClose } = connect(
      mock(
        { interceptors: [ws.request.open(() => opened.promise)] },
        { baseUrl: '/graphql', configs: [graphql.subscription('Users', handler)] }
      )
    );

    const message = onMessage(subscribe('subscription Users { users }'));
    const closed = onClose(1000, '');
    opened.resolve();
    await Promise.all([message, closed]);

    expect(handler).not.toHaveBeenCalled();
  });

  it.each(['server interceptor', 'component interceptor', 'handler'])(
    'Should ignore a late rejection from the cancelled %s after ID reuse',
    async (stage) => {
      const started = Promise.withResolvers<void>();
      const pending = Promise.withResolvers<void>();
      const wait = vi.fn().mockImplementationOnce(() => {
        started.resolve();
        return pending.promise;
      });
      const { onMessage, messages } = connect(
        mock(
          {
            interceptors: stage === 'server interceptor' ? [graphql.request.subscription(wait)] : []
          },
          {
            baseUrl: '/graphql',
            interceptors:
              stage === 'component interceptor' ? [graphql.request.subscription(wait)] : [],
            configs: [
              graphql.subscription('Users', stage === 'handler' ? wait : { data: {} }),
              graphql.subscription('Rooms', { data: { rooms: [] } })
            ]
          }
        )
      );

      const first = onMessage(subscribe('subscription Users { users }'));
      await started.promise;
      await onMessage(JSON.stringify({ type: 'complete', id: '1' }));
      await onMessage(subscribe('subscription Rooms { rooms }'));
      pending.reject(new Error('cancelled'));
      await first;
      await onMessage(JSON.stringify({ type: 'ping' }));

      expect(messages).toStrictEqual([
        { id: '1', type: 'next', payload: { data: { rooms: [] } } },
        { type: 'pong' }
      ]);
    }
  );

  it('Should complete without delay when the interceptor suppresses an update', async () => {
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        interceptors: [graphql.response.subscription(() => undefined)],
        configs: [
          graphql.subscription(
            'Users',
            ({ next, complete }) => {
              next({ data: {} });
              complete();
            },
            { delay: 100 }
          )
        ]
      })
    );

    vi.useFakeTimers();
    try {
      const result = onMessage(subscribe('subscription Users { users }'));
      await vi.advanceTimersByTimeAsync(0);
      expect(messages).toStrictEqual([{ id: '1', type: 'complete' }]);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });

  it('Should complete only once and ignore subsequent updates and the returned result', async () => {
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        configs: [
          graphql.subscription('Users', ({ next, complete }) => {
            next({ data: { users: [] } });
            complete();
            complete();
            next({ data: { ignored: true } });
            return { data: { ignored: true } };
          })
        ]
      })
    );

    await onMessage(subscribe('subscription Users { users }'));

    expect(messages).toStrictEqual([
      { id: '1', type: 'next', payload: { data: { users: [] } } },
      { id: '1', type: 'complete' }
    ]);
  });

  it('Should finish queued updates if the handler rejects after calling complete', async () => {
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        interceptors: [
          graphql.response.subscription(async (payload) => {
            started.resolve();
            await release.promise;
            return payload;
          })
        ],
        configs: [
          graphql.subscription('Users', async ({ next, complete }) => {
            next({ data: {} });
            complete();
            await started.promise;
            throw new Error('already completed');
          })
        ]
      })
    );

    const result = onMessage(subscribe('subscription Users { users }'));
    await started.promise;
    release.resolve();
    await result;

    expect(messages).toStrictEqual([
      { id: '1', type: 'next', payload: { data: {} } },
      { id: '1', type: 'complete' }
    ]);
  });

  it('Should discard pending updates after unsubscribe even when the ID is reused', async () => {
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const handlers: GraphqlTransportWsParams[] = [];
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        interceptors: [
          graphql.response.subscription(async (payload) => {
            started.resolve();
            await release.promise;
            return payload;
          })
        ],
        configs: [
          graphql.subscription('Users', (params) => {
            handlers.push(params);
            params.next({ data: { index: handlers.length } });
          })
        ]
      })
    );

    const first = onMessage(subscribe('subscription Users { users }'));
    await started.promise;
    await onMessage(JSON.stringify({ type: 'complete', id: '1' }));
    const second = onMessage(subscribe('subscription Users { users }'));
    release.resolve();
    await Promise.all([first, second]);
    handlers[0].next({ data: { ignored: true } });
    handlers[0].complete();
    await onMessage(JSON.stringify({ type: 'ping' }));

    expect(messages).toStrictEqual([
      { id: '1', type: 'next', payload: { data: { index: 2 } } },
      { type: 'pong' }
    ]);
  });

  it('Should delay subscription responses by the configured delay', async () => {
    const { onMessage, messages } = connect(
      mock({
        baseUrl: '/graphql',
        configs: [graphql.subscription('Users', { data: {} }, { delay: 100 })]
      })
    );
    vi.useFakeTimers();
    try {
      const result = onMessage(subscribe('subscription Users { users }'));
      await vi.advanceTimersByTimeAsync(99);
      expect(messages).toStrictEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      await result;
      expect(messages).toStrictEqual([{ id: '1', type: 'next', payload: { data: {} } }]);
    } finally {
      vi.useRealTimers();
    }
  });
});
