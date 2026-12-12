import { describe, expect, it, vi } from 'vitest';

import { createMockServer, mock, rest } from '../../../index';

describe('createRestHandler: routing', () => {
  it.each(['/users', '/usersForCreators'])(
    'Should match %s with a regular expression',
    async (path) => {
      const user = { name: 'John', surname: 'Doe' };
      const engine = createMockServer(mock({ configs: [rest.get(/^\/us(.+?)rs$/, user)] }));

      const response = await engine.handleRequest(new Request(`http://localhost${path}`));

      expect(response.status).toBe(200);
      expect(await response.json()).toStrictEqual(user);
    }
  );

  it('Should decode path parameters after a multi-segment wildcard', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/users/**/:name', ({ params }) => Response.json(params))]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/users/some/nested/John%20Doe/')
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toHaveProperty('name', 'John Doe');
  });

  it('Should match path parameters and reject malformed values', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/users/:id', ({ params }) => Response.json(params), {
            match: { params: { id: '123' } }
          })
        ]
      })
    );

    const matched = await engine.handleRequest(new Request('http://localhost/users/123'));

    expect(matched.status).toBe(200);
    expect(await matched.json()).toStrictEqual({ id: '123' });

    const unmatched = await engine.handleRequest(new Request('http://localhost/users/456'));

    expect(unmatched.status).toBe(404);

    const malformed = await engine.handleRequest(new Request('http://localhost/users/%ZZ'));

    expect(malformed.status).toBe(400);
  });

  it('Should prefer a static path even when a parameterized route matches more conditions', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get(
            '/users/:id',
            { source: 'parameterized' },
            { match: { headers: { key1: 'value1', key2: 'value2' } } }
          ),
          rest.get('/users/123', { source: 'static' }, { match: { headers: { key1: 'value1' } } })
        ]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/users/123', {
        headers: { key1: 'value1', key2: 'value2' }
      })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ source: 'static' });
  });

  it('Should select the most specific matching conditions and ignore header case', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get(
            '/users',
            { name: 'John', surname: 'Doe' },
            { match: { headers: { 'X-Role': 'admin' } } }
          ),
          rest.get(
            '/users',
            { name: 'John', surname: 'Smith' },
            { match: { headers: { 'X-Role': 'admin' }, queries: { team: 'dev' } } }
          )
        ]
      })
    );

    const url = 'http://localhost/users?team=dev&page=1';
    const response = await engine.handleRequest(
      new Request(url, { headers: { 'x-role': 'admin', 'x-extra': 'value' } })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ name: 'John', surname: 'Smith' });

    const unmatched = await engine.handleRequest(new Request(url));

    expect(unmatched.status).toBe(404);
  });
});

describe('createRestHandler: request body', () => {
  it.each([
    ['text/plain', 'hello', 'hello'],
    ['application/problem+json', '{"error":"invalid"}', { error: 'invalid' }],
    ['application/x-www-form-urlencoded', 'name=John+Doe', { name: 'John Doe' }]
  ])('Should parse %s', async (type, body, expected) => {
    const engine = createMockServer(
      mock({
        configs: [rest.post('/users', ({ body }) => Response.json(body))]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/users', {
        method: 'POST',
        headers: { 'Content-Type': type },
        body
      })
    );

    expect(await response.json()).toStrictEqual(expected);
  });

  it('Should expose multipart fields and uploaded files', async () => {
    const form = new FormData();
    form.set('name', 'John');
    form.set('file', new File(['hello'], 'message.txt'));
    const engine = createMockServer(
      mock({
        configs: [
          rest.post<{ body: { name: string; file: File } }>('/users', async ({ body }) =>
            Response.json({
              name: body.name,
              filename: body.file.name,
              text: await body.file.text()
            })
          )
        ]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/users', { method: 'POST', body: form })
    );

    expect(await response.json()).toStrictEqual({
      name: 'John',
      filename: 'message.txt',
      text: 'hello'
    });
  });
});

describe('createRestHandler: response', () => {
  it('Should expose the request URL, headers and matched queries', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get(
            '/users',
            ({ request, match }) => {
              const response = Response.json(
                {
                  url: request.url,
                  query: match.queries,
                  header: request.headers.get('key1'),
                  hasHeaderInList: request.headers.has('key1')
                },
                { status: 201 }
              );
              response.headers.set('key1', 'value1');
              response.headers.append('key2', 'value2');

              return response;
            },
            { match: { queries: { key1: 'value1' } } }
          )
        ]
      })
    );

    const url = 'http://localhost/users?key1=value1';
    const response = await engine.handleRequest(new Request(url, { headers: { key1: 'value1' } }));

    expect(response.status).toBe(201);
    expect(response.headers.get('key1')).toBe('value1');
    expect(response.headers.get('key2')).toBe('value2');
    expect(await response.json()).toStrictEqual({
      url,
      query: { key1: 'value1' },
      header: 'value1',
      hasHeaderInList: true
    });
  });

  it('Should read cookies and append separate cookies with their options', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/users', ({ cookies, setCookie, clearCookie }) => {
            const response = Response.json({ token: cookies.token });
            setCookie(response, 'token', 'abc');
            setCookie(response, 'session', 'xyz', { maxAge: 1000 });
            clearCookie(response, 'old', { path: '/users' });
            return response;
          })
        ]
      })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/users', { headers: { cookie: 'token=abc' } })
    );

    expect(await response.json()).toStrictEqual({ token: 'abc' });
    expect(response.headers.getSetCookie()).toStrictEqual([
      'token=abc; Path=/',
      'session=xyz; Max-Age=1000; Path=/',
      'old=; Max-Age=0; Path=/users; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    ]);
  });

  it('Should preserve plain text and its content type', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get(
            '/users',
            () => new Response('plain text', { headers: { 'Content-Type': 'text/plain' } })
          )
        ]
      })
    );

    const response = await engine.handleRequest(new Request('http://localhost/users'));

    expect(response.headers.get('content-type')).toBe('text/plain');
    expect(await response.text()).toBe('plain text');
  });

  it('Should distinguish JSON null from a response without a body', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/users', null), rest.delete('/users', null, { status: 204 })]
      })
    );

    const url = 'http://localhost/users';
    const result = await engine.handleRequest(new Request(url));

    expect(await result.text()).toBe('null');

    const deleted = await engine.handleRequest(new Request(url, { method: 'DELETE' }));

    expect(deleted.status).toBe(204);
    expect(deleted.body).toBeNull();
  });

  it('Should apply the configured delay and status to inline data', async () => {
    const user = { name: 'John', surname: 'Doe' };
    const engine = createMockServer(
      mock({ configs: [rest.get('/users', user, { status: 500, delay: 1000 })] })
    );

    vi.useFakeTimers();

    try {
      const resolved = vi.fn((response: Response) => response);

      const result = engine.handleRequest(new Request('http://localhost/users')).then(resolved);

      await vi.advanceTimersByTimeAsync(999);

      expect(resolved).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      const response = await result;

      expect(response.status).toBe(500);
      expect(await response.json()).toStrictEqual(user);
    } finally {
      vi.useRealTimers();
    }
  });
});
