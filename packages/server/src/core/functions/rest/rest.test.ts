import { describe, expect, it, vi } from 'vitest';

import { createMockServer, mock } from '../../../index';
import { rest } from './rest';

describe('rest', () => {
  it('Should build config for inline primitive response', () => {
    const result = rest.get('/users', 'value');

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: 'value',
      match: {},
      settings: {}
    });
  });

  it('Should treat an unbranded file key as inline response data', () => {
    const response = { file: '/tmp/user.json' };
    const result = rest.get('/users', response);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: response,
      match: {},
      settings: {}
    });
  });

  it('Should treat an unbranded polling key as inline response data', () => {
    const response = {
      polling: [{ response: 'ordinary response data' }]
    };
    const result = rest.get('/users', response);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: response,
      match: {},
      settings: {}
    });
  });

  it('Should build config for handler', () => {
    const handler = vi.fn();
    const result = rest.get('/users', handler);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: handler,
      match: {},
      settings: {}
    });
  });

  it('Should keep the polling definition in the config', () => {
    const polling = rest.polling([
      { handler: () => new Response(), time: 100 },
      { response: { ok: 'response' }, time: 200 },
      { file: '/tmp/user.json', time: 300 }
    ]);

    expect(rest.get('/users', polling)).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: polling,
      match: {},
      settings: {}
    });
  });

  it('Should build config for file', () => {
    const result = rest.get('/users', rest.file('/tmp/user.json'));

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: rest.file('/tmp/user.json'),
      match: {},
      settings: {}
    });
  });

  it('Should build config for generator resolver', () => {
    const handler = function* () {
      yield Response.json({ count: 1 });
      return Response.json({ count: 2 });
    };
    const result = rest.get('/users', handler);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: expect.any(Function),
      match: {},
      settings: {}
    });
  });

  it('Should restart generators independently for each engine', async () => {
    const config = mock({
      configs: [
        rest.get('/users', function* () {
          yield Response.json({ count: 1 });
          return Promise.resolve(Response.json({ count: 2 }));
        })
      ]
    });
    const first = createMockServer(config);
    const second = createMockServer(config);
    const request = new Request('http://localhost/users');

    const firstCycleOne = await first.handleRequest(request);
    const firstCycleTwo = await first.handleRequest(request);
    const firstRestarted = await first.handleRequest(request);

    expect(await firstCycleOne.json()).toEqual({ count: 1 });
    expect(await firstCycleTwo.json()).toEqual({ count: 2 });
    expect(await firstRestarted.json()).toEqual({ count: 1 });

    const secondCycleOne = await second.handleRequest(request);

    expect(await secondCycleOne.json()).toEqual({ count: 1 });
  });

  it('Should build request config for every rest method', () => {
    const methods = ['delete', 'get', 'options', 'patch', 'post', 'put'] as const;

    methods.forEach((method) => {
      const result = (rest[method] as any)('/users', { ok: true });

      expect(result).toStrictEqual({
        kind: 'rest',
        method,
        path: '/users',
        data: { ok: true },
        match: {},
        settings: {}
      });
    });
  });

  it('Should keep provided settings for request', () => {
    const result = rest.get('/users', { ok: true }, { delay: 150, status: 200 });

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: { ok: true },
      match: {},
      settings: { delay: 150, status: 200 }
    });
  });

  it('Should use match from settings', () => {
    const result = rest.get(
      '/users',
      { ok: true },
      {
        delay: 150,
        match: {
          headers: {
            key: 'value'
          }
        },
        status: 200
      }
    );

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users',
      data: { ok: true },
      match: {
        headers: {
          key: 'value'
        }
      },
      settings: { delay: 150, status: 200 }
    });
  });

  it('Should build config for SSE request', () => {
    const result = rest.sse('/users/stream', () => undefined);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'get',
      path: '/users/stream',
      data: expect.any(Function),
      match: {},
      settings: {}
    });
  });

  it('Should build config for stream request', () => {
    const result = rest.stream('/users/stream', () => undefined);

    expect(result).toStrictEqual({
      kind: 'rest',
      method: 'post',
      path: '/users/stream',
      data: expect.any(Function),
      match: {},
      settings: {}
    });
  });

  it('Should stream SSE metadata and close on abort', async () => {
    const controller = new AbortController();
    const engine = createMockServer(
      mock({
        configs: [
          rest.sse('/events', ({ client }) => {
            client.send('msg', { id: 'id-1', event: 'user.created', retry: 1500 });
          })
        ]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/events', { signal: controller.signal })
    );

    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(response.headers.get('cache-control')).toBe('no-cache');

    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    const firstChunk = await reader.read();

    expect(firstChunk.value).toBe('id: id-1\nevent: user.created\nretry: 1500\ndata: msg\n\n');

    controller.abort();
    const afterAbort = await reader.read();

    expect(afterAbort.done).toBe(true);
  });

  it('Should send the POST body and finish the stream when the client closes it', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.stream<{ body: { message: string } }>('/events', ({ body, client }) => {
            client.send(body.message);
            client.close();
          })
        ]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'hello' })
      })
    );

    expect(await response.text()).toBe('data: hello\n\n');
  });
});
