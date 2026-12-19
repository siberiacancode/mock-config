import { describe, expect, it, vi } from 'vitest';

import type { MockServerEngine } from '../../index';

import { createMockServer, graphql, http, mock, rest } from '../../index';

const get = (path: string) => new Request(`http://localhost${path}`);

const post = (body: object) =>
  new Request('http://localhost/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

const getJson = async (engine: MockServerEngine, path: string) => {
  const response = await engine.handleRequest(get(path));
  return response.json();
};

describe('REST route preparation', () => {
  it('Should keep parameter names independent from regexp syntax and decode only selected candidates', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/orders/:order-id', ({ params }) => Response.json(params['order-id'])),
          rest.get('/orders/%ZZ', 'literal'),
          rest.get('/ok', 'ok')
        ]
      })
    );

    expect(await getJson(engine, '/orders/42')).toBe('42');
    expect(await getJson(engine, '/ok')).toBe('ok');
    expect(await getJson(engine, '/orders/%ZZ')).toBe('literal');
  });

  it('Should reject duplicate names at the path argument', () => {
    expect(() => rest.get('/orders/:id/lines/:id', {})).toThrow(
      /rest\.get\(\) • argument 1\s+Duplicate path parameter "id"/
    );
  });

  it('Should distinguish internal slashes and ignore trailing ones', async () => {
    const engine = createMockServer(
      mock({ configs: [rest.get('/a/b', 1), rest.get('/a//b', 2), rest.get('/users//', 3)] })
    );

    expect(await getJson(engine, '/a/b')).toBe(1);
    expect(await getJson(engine, '/a//b')).toBe(2);
    for (const path of ['/users', '/users/', '/users//'])
      expect(await getJson(engine, path)).toBe(3);
  });

  it('Should only advance the selected queue and keep generator state local to each engine', async () => {
    const config = mock({
      configs: [
        rest.get('/', rest.polling([{ response: 1 }, { response: 2 }]), {
          match: { queries: { poll: 'yes' } }
        }),
        rest.get('/', function* () {
          yield Response.json('first');
          return Response.json('second');
        })
      ]
    });

    const first = createMockServer(config);
    const second = createMockServer(config);

    expect(await getJson(first, '/')).toBe('first');
    expect(await getJson(first, '/?poll=yes')).toBe(1);

    expect(await getJson(second, '/?poll=yes')).toBe(1);
    expect(await getJson(second, '/')).toBe('first');

    expect(await getJson(first, '/')).toBe('second');
    expect(await getJson(first, '/?poll=yes')).toBe(2);
  });
});

describe('HTTP query parameters', () => {
  it('Should match the same nested queries and arrays that the handler receives', async () => {
    const queries = { filter: { id: '3' }, tags: ['a', 'b'], key: ['1', '2'] };
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/users', 'fallback'),
          rest.get('/users', ({ queries }) => Response.json(queries), { match: { queries } })
        ]
      })
    );
    const response = await engine.handleRequest(
      get('/users?filter[id]=3&tags[]=a&tags[]=b&key=1&key=2')
    );
    expect(await response.json()).toEqual(queries);
  });
});

describe('REST and GraphQL on the same path', () => {
  const config = mock({
    configs: [
      rest.get('/', 'rest'),
      rest.post('/', 'rest'),
      graphql.query('User', { data: { fallback: true } }),
      graphql.query('User', ({ variables }) => Response.json({ data: variables }), {
        match: { variables: { id: '1' } }
      })
    ]
  });

  it.each([
    ['variables', '{"id":"1"}'],
    ['variables[id]', '1']
  ])('Should match GraphQL GET with %s=%s', async (key, value) => {
    const engine = createMockServer(config);
    const search = new URLSearchParams({ query: 'query User { user }', [key]: value });
    expect(await getJson(engine, `/?${search}`)).toEqual({ data: { id: '1' } });
  });

  it.each([get('/'), post({})])('Should use REST for $method without a query', async (request) => {
    const response = await createMockServer(config).handleRequest(request);
    expect(await response.json()).toBe('rest');
  });

  it.each([
    { request: get('/?query='), status: 400 },
    { request: post({ query: '{' }), status: 400 },
    { request: post({ query: null }), status: 400 },
    { request: get('/?query={missing}'), status: 404 },
    { request: post({ query: '{missing}' }), status: 404 }
  ])('Should keep the GraphQL $status error on $request.method', async ({ request, status }) => {
    const response = await createMockServer(config).handleRequest(request);
    expect(response.status).toBe(status);
    expect(await response.json()).toHaveProperty('errors');
  });
});

describe('Response bodies', () => {
  it('Should pass the selected byte range to the reader and skip reading for HEAD and 304', async () => {
    const engine = createMockServer(mock({ staticPath: '/files' }));
    const readFile = vi.fn(() => new TextEncoder().encode('234'));
    const options = { statFile: () => ({ size: 10, version: 'v1' }), readFile };
    const request = get('/data.txt');
    const result = await engine.handleRequest(
      new Request(request, { headers: { Range: 'bytes=2-4' } }),
      options
    );
    expect(readFile).toHaveBeenCalledWith('files/data.txt', { start: 2, end: 4 });
    expect(await result.text()).toBe('234');

    const head = await engine.handleRequest(new Request(request, { method: 'HEAD' }), options);
    expect(head.headers.get('Content-Length')).toBe('10');
    const headers = { 'If-None-Match': head.headers.get('etag')! };
    const unchanged = await engine.handleRequest(new Request(request, { headers }), options);
    expect(unchanged.status).toBe(304);
    expect(unchanged.body).toBeNull();
    expect(readFile).toHaveBeenCalledTimes(1);
  });

  it.each(['/assets/report.txt', '/report'])(
    'Should reuse the bytes returned by a reader without statFile for %s',
    async (url) => {
      const engine = createMockServer(
        mock(
          { staticPath: { prefix: '/assets', path: '/files' } },
          { configs: [rest.get('/report', rest.file('files/report.txt'))] }
        )
      );
      const readFile = vi.fn(() => new TextEncoder().encode('report'));

      const response = await engine.handleRequest(get(url), { readFile });

      expect(await response.text()).toBe('report');
      expect(readFile).toHaveBeenCalledOnce();
    }
  );

  it('Should pass a range stream through and propagate cancellation', async () => {
    const engine = createMockServer(mock({ staticPath: '/files' }));
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({ cancel });
    const readFile = vi.fn(() => body);
    const response = await engine.handleRequest(
      new Request(get('/data.bin'), { headers: { Range: 'bytes=1-3' } }),
      { statFile: () => ({ size: 10, version: 'v1' }), readFile }
    );

    expect(response.status).toBe(206);
    expect(readFile).toHaveBeenCalledWith('files/data.bin', { start: 1, end: 3 });
    expect(response.body).toBe(body);
    await response.body!.cancel();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('Should cancel a file stream when a response interceptor replaces it', async () => {
    const cancel = vi.fn();
    const engine = createMockServer(
      mock({
        configs: [rest.get('/report', rest.file('report.txt'))],
        interceptors: [http.response.all(() => new Response('replacement'))]
      })
    );
    const response = await engine.handleRequest(get('/report'), {
      statFile: () => ({ size: 10, version: 'v1' }),
      readFile: () => new ReadableStream<Uint8Array>({ cancel })
    });

    expect(await response.text()).toBe('replacement');
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('Should keep the stream open when an interceptor reuses the body', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/report', rest.file('report.txt'))],
        interceptors: [
          http.response.all(({ body }) => new Response(body, { headers: { 'X-Report': 'ready' } }))
        ]
      })
    );

    const response = await engine.handleRequest(get('/report'), {
      statFile: () => ({ size: 6, version: 'v1' }),
      readFile: () => new Blob(['report']).stream()
    });

    expect(response.headers.get('X-Report')).toBe('ready');
    expect(await response.text()).toBe('report');
  });

  it('Should check the file without opening a stream for a bodyless status', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/report', rest.file('report.txt'), { status: 204 })]
      })
    );
    const readFile = vi.fn(() => new ReadableStream<Uint8Array>());
    const response = await engine.handleRequest(get('/report'), {
      statFile: () => ({ size: 10, version: 'v1' }),
      readFile
    });

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(readFile).not.toHaveBeenCalled();
  });

  it.each(['application/octet-stream', 'application/json'])(
    'Should pass an open %s stream through without waiting for it to finish',
    async (type) => {
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([42]));
        }
      });
      const engine = createMockServer(
        mock({
          configs: [
            rest.get('/', () => new Response(stream, { headers: { 'Content-Type': type } }))
          ]
        })
      );
      const response = await engine.handleRequest(get('/'));
      const reader = response.body!.getReader();
      expect((await reader.read()).value).toEqual(new Uint8Array([42]));
      await reader.cancel();
    }
  );
});
