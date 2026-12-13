import { describe, expect, it } from 'vitest';

import type { Cors } from '@/utils/types';

import { createMockServer, http, mock, rest } from '../../index';

describe('Configured CORS', () => {
  const testOrigin = 'https://test.com';

  it('Should route requests without an Origin header and omit CORS headers', async () => {
    const engine = createMockServer(
      mock({ cors: { origin: testOrigin } }, { configs: [rest.get('/', 'ok')] })
    );

    const response = await engine.handleRequest(new Request('http://localhost/'));

    expect(await response.json()).toBe('ok');
    expect(response.headers.has('access-control-allow-origin')).toBe(false);
    expect(response.headers.has('access-control-allow-credentials')).toBe(false);
    expect(response.headers.has('access-control-expose-headers')).toBe(false);
  });

  it('Should match the same global origin pattern on consecutive requests', async () => {
    const engine = createMockServer(
      mock({ cors: { origin: /^https:\/\/test\.com$/g } }, { configs: [rest.get('/', 'ok')] })
    );

    for (let i = 0; i < 2; i++) {
      const response = await engine.handleRequest(
        new Request('http://localhost/', { headers: { origin: testOrigin } })
      );

      expect(response.headers.get('access-control-allow-origin')).toBe(testOrigin);
    }
  });

  it('Should fill missing CORS headers and preserve route and interceptor overrides', async () => {
    const engine = createMockServer(
      mock(
        { cors: { origin: testOrigin } },
        {
          configs: [
            rest.get(
              '/',
              () =>
                new Response('ok', {
                  headers: { 'Access-Control-Expose-Headers': 'X-User' }
                })
            )
          ],
          interceptors: [
            http.response.all((response) => {
              response.headers.set('Access-Control-Allow-Credentials', 'false');
              return response;
            })
          ]
        }
      )
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/', { headers: { origin: testOrigin } })
    );

    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': testOrigin,
      'access-control-allow-credentials': 'false',
      'access-control-expose-headers': 'X-User'
    });
  });

  it('Should add CORS headers to an immutable redirect from the last interceptor', async () => {
    const engine = createMockServer(
      mock(
        { cors: { origin: testOrigin } },
        {
          configs: [rest.get('/', 'ok')],
          interceptors: [http.response.all(() => Response.redirect('https://test.com/login'))]
        }
      )
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/', { headers: { origin: testOrigin } })
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://test.com/login');
    expect(response.headers.get('access-control-allow-origin')).toBe(testOrigin);
  });

  it('Should send default preflight headers for an allowed origin', async () => {
    const cors: Cors = {
      origin: testOrigin
    };

    const engine = createMockServer(mock({ cors }, { configs: [rest.get('/', 'ok')] }));

    const response = await engine.handleRequest(
      new Request('http://localhost/', {
        method: 'OPTIONS',
        headers: { origin: testOrigin, 'Access-Control-Request-Method': 'GET' }
      })
    );

    expect(response.status).toBe(204);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-headers': '*',
      'access-control-expose-headers': '*',
      'access-control-allow-methods': 'GET,OPTIONS,PUT,PATCH,POST,DELETE',
      'access-control-allow-origin': 'https://test.com',
      'access-control-max-age': '3600',
      'access-control-allow-credentials': 'true'
    });
  });

  it('Should route ordinary OPTIONS requests with an allowed origin', async () => {
    const engine = createMockServer(
      mock({ cors: { origin: testOrigin } }, { configs: [rest.options('/', 'ok')] })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/', { method: 'OPTIONS', headers: { origin: testOrigin } })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toBe('ok');
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': testOrigin,
      'access-control-allow-credentials': 'true',
      'access-control-expose-headers': '*'
    });
    expect(response.headers.get('access-control-allow-methods')).toBeNull();
    expect(response.headers.get('access-control-allow-headers')).toBeNull();
    expect(response.headers.get('access-control-max-age')).toBeNull();
  });

  it('Should preserve the body for the route when cors.origin reads it', async () => {
    const cors: Cors = {
      origin: async (request) => (await request.json()).origin
    };
    const engine = createMockServer(
      mock({ cors }, { configs: [rest.post('/', ({ body }) => Response.json(body))] })
    );

    const response = await engine.handleRequest(
      new Request('http://localhost/', {
        method: 'POST',
        headers: { origin: testOrigin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: testOrigin })
      })
    );

    expect(response.headers.get('access-control-allow-origin')).toBe(testOrigin);
    expect(await response.json()).toEqual({ origin: testOrigin });
  });

  it('Should send default CORS headers for an allowed origin', async () => {
    const cors: Cors = {
      origin: testOrigin
    };

    const engine = createMockServer(mock({ cors }, { configs: [rest.get('/', 'ok')] }));

    const response = await engine.handleRequest(
      new Request('http://localhost/', { headers: { origin: testOrigin } })
    );

    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': 'https://test.com',
      'access-control-allow-credentials': 'true',
      'access-control-expose-headers': '*'
    });

    expect(response.headers.get('access-control-allow-headers')).toBeNull();
    expect(response.headers.get('access-control-allow-methods')).toBeNull();
    expect(response.headers.get('access-control-max-age')).toBeNull();
  });

  it('Should resolve allowed origins from the standard Request', async () => {
    const requests: Request[] = [];
    const engine = createMockServer(
      mock(
        {
          cors: {
            origin: async (request) => {
              requests.push(request);
              return request.headers.get('x-site') === 'public'
                ? [testOrigin, /\.test\.com$/g]
                : [];
            }
          }
        },
        { configs: [rest.get('/', 'ok')] }
      )
    );

    const allowed = await engine.handleRequest(
      new Request('http://localhost/', { headers: { origin: testOrigin, 'X-Site': 'public' } })
    );
    const denied = await engine.handleRequest(
      new Request('http://localhost/', { headers: { origin: testOrigin } })
    );

    expect(requests).toEqual([expect.any(Request), expect.any(Request)]);
    expect(allowed.headers.get('access-control-allow-origin')).toBe(testOrigin);
    expect(denied.status).toBe(200);
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  });

  describe.each([
    { label: 'a different origin', origin: 'https://other.com' },
    { label: 'an empty list', origin: [] },
    { label: 'a non-matching pattern', origin: /https:\/\/other\.com/g },
    { label: 'a synchronous callback', origin: () => 'https://other.com' },
    { label: 'an asynchronous callback', origin: async () => 'https://other.com' }
  ])('Origin rejected by $label', ({ origin }) => {
    it('Should omit CORS headers for preflight requests', async () => {
      const cors: Cors = { origin };
      const engine = createMockServer(mock({ cors }, { configs: [rest.get('/', 'ok')] }));

      const response = await engine.handleRequest(
        new Request('http://localhost/', {
          method: 'OPTIONS',
          headers: { origin: testOrigin, 'Access-Control-Request-Method': 'GET' }
        })
      );

      expect(response.headers.get('access-control-allow-headers')).toBeNull();
      expect(response.headers.get('access-control-expose-headers')).toBeNull();
      expect(response.headers.get('access-control-allow-methods')).toBeNull();
      expect(response.headers.get('access-control-allow-origin')).toBeNull();
      expect(response.headers.get('access-control-max-age')).toBeNull();
      expect(response.headers.get('access-control-allow-credentials')).toBeNull();
    });

    it('Should omit CORS headers for ordinary requests', async () => {
      const cors: Cors = { origin };

      const engine = createMockServer(mock({ cors }, { configs: [rest.get('/', 'ok')] }));

      const response = await engine.handleRequest(
        new Request('http://localhost/', { headers: { origin: testOrigin } })
      );

      expect(response.headers.get('access-control-allow-origin')).toBeNull();
      expect(response.headers.get('access-control-allow-credentials')).toBeNull();
      expect(response.headers.get('access-control-expose-headers')).toBeNull();
    });
  });

  const corsParamsAndHeaders: { params: Omit<Cors, 'origin'>; headers: Record<string, string> }[] =
    [
      {
        params: { allowedHeaders: ['header1', 'header2'] },
        headers: {
          'access-control-allow-headers': 'header1, header2'
        }
      },
      {
        params: { exposedHeaders: ['header1', 'header2'] },
        headers: {
          'access-control-expose-headers': 'header1, header2'
        }
      },
      {
        params: { maxAge: 10000 },
        headers: {
          'access-control-max-age': '10000'
        }
      },
      {
        params: { methods: ['GET', 'POST'] },
        headers: {
          'access-control-allow-methods': 'GET, POST'
        }
      },
      {
        params: { credentials: false },
        headers: {
          'access-control-allow-credentials': 'false'
        }
      }
    ];

  it.each(corsParamsAndHeaders)(
    'Should set preflight response headers for $params',
    async ({ params, headers }) => {
      const cors: Cors = {
        origin: testOrigin,
        ...params
      };

      const engine = createMockServer(mock({ cors }, { configs: [rest.get('/', 'ok')] }));

      const response = await engine.handleRequest(
        new Request('http://localhost/', {
          method: 'OPTIONS',
          headers: { origin: testOrigin, 'Access-Control-Request-Method': 'GET' }
        })
      );

      expect(Object.fromEntries(response.headers)).toMatchObject(headers);
    }
  );
});
