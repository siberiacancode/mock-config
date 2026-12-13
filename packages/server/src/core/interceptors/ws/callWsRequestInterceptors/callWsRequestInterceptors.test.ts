import { describe, expect, it, vi } from 'vitest';

import type { WsFrame } from '@/utils/types';

import { graphql, ws } from '@/core/interceptors';

import { callWsRequestInterceptors } from './callWsRequestInterceptors';

const connection = { id: 1, timestamp: Date.now(), context: {}, send: vi.fn(), close: vi.fn() };
const event = { id: 1, timestamp: Date.now() };
const broadcast = vi.fn();
const context = {
  connection,
  request: new Request('http://localhost'),
  cookies: {},
  queries: {},
  broadcast,
  setDelay: vi.fn()
};

const frame: WsFrame = {
  isBinary: false,
  raw: '{"type":"ping"}'
};

describe('callWsRequestInterceptors: order of calls', () => {
  it('Should call passed interceptors in order', async () => {
    const firstInterceptor = vi.fn();
    const secondInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [ws.request.all(firstInterceptor), ws.request.open(secondInterceptor)]
    );

    expect(firstInterceptor).toBeCalledTimes(1);
    expect(secondInterceptor).toBeCalledTimes(1);
    expect(firstInterceptor.mock.invocationCallOrder[0]).toBeLessThan(
      secondInterceptor.mock.invocationCallOrder[0]
    );
  });
});

describe('callWsRequestInterceptors: interceptors filtering', () => {
  it('Should call only interceptors matched by event', async () => {
    const allInterceptor = vi.fn();
    const openInterceptor = vi.fn();
    const closeInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [
        ws.request.all(allInterceptor),
        ws.request.open(openInterceptor),
        ws.request.close(closeInterceptor)
      ]
    );

    expect(allInterceptor).toBeCalledTimes(1);
    expect(openInterceptor).toBeCalledTimes(1);
    expect(closeInterceptor).toBeCalledTimes(0);
  });

  it('Should call graphql subscription interceptors for graphql-ws message', async () => {
    const messageInterceptor = vi.fn();
    const subscriptionInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'message', messageType: 'graphql-ws' },
        ...context
      },
      [
        ws.request.message(messageInterceptor),
        graphql.request.subscription(subscriptionInterceptor)
      ]
    );

    expect(messageInterceptor).toBeCalledTimes(1);
    expect(subscriptionInterceptor).toBeCalledTimes(1);
  });

  it('Should call raw interceptors only for raw message', async () => {
    const rawInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'message', messageType: 'raw' },
        ...context
      },
      [ws.request.raw(rawInterceptor)]
    );

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'message', messageType: 'graphql-ws' },
        ...context
      },
      [ws.request.raw(rawInterceptor)]
    );

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [ws.request.raw(rawInterceptor)]
    );

    expect(rawInterceptor).toBeCalledTimes(1);
  });

  it('Should not call graphql subscription interceptors for raw message', async () => {
    const subscriptionInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'message', messageType: 'raw' },
        ...context
      },
      [graphql.request.subscription(subscriptionInterceptor)]
    );

    expect(subscriptionInterceptor).toBeCalledTimes(0);
  });

  it('Should not call response interceptors', async () => {
    const responseInterceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [ws.response.open(responseInterceptor)]
    );

    expect(responseInterceptor).toBeCalledTimes(0);
  });
});

describe('callWsRequestInterceptors: params functions', () => {
  it('Should correctly provide frame for message event', async () => {
    const interceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'message', messageType: 'raw' },
        frame,
        ...context
      },
      [ws.request.message(interceptor)]
    );

    expect(interceptor.mock.calls[0][0].frame).toStrictEqual(frame);
  });

  it('Should correctly provide code and reason for close event', async () => {
    const interceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'close' },
        code: 1000,
        reason: 'normal closure',
        ...context
      },
      [ws.request.close(interceptor)]
    );

    expect(interceptor.mock.calls[0][0]).toMatchObject({
      code: 1000,
      reason: 'normal closure'
    });
  });

  it('Should correctly provide error for error event', async () => {
    const interceptor = vi.fn();
    const error = new Error('boom');

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'error' },
        error,
        ...context
      },
      [ws.request.error(interceptor)]
    );

    expect(interceptor.mock.calls[0][0].error).toBe(error);
  });

  it('Should not provide frame, code and reason for open event', async () => {
    const interceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [ws.request.open(interceptor)]
    );

    const params = interceptor.mock.calls[0][0];
    expect(params.frame).toBeUndefined();
    expect(params.code).toBeUndefined();
    expect(params.reason).toBeUndefined();
  });

  it('Should correctly provide connection, broadcast and setDelay', async () => {
    const interceptor = vi.fn();

    await callWsRequestInterceptors(
      {
        event,
        meta: { type: 'ws', event: 'open' },
        ...context
      },
      [ws.request.open(interceptor)]
    );

    const params = interceptor.mock.calls[0][0];
    expect(params.connection).toBe(connection);
    expect(params.connection.send).toBe(connection.send);
    expect(params.broadcast).toBe(broadcast);
    expect(typeof params.setDelay).toBe('function');
  });
});
