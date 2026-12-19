import { describe, expect, it, vi } from 'vitest';

import { createMockServer, graphql, http, mock, rest } from '../../../../index';

describe('HTTP request interceptors', () => {
  it('Should call a shared handler once for each registered method', async () => {
    const handler = vi.fn();
    const engine = createMockServer(
      mock({
        configs: [rest.get('/', 'ok'), rest.post('/', 'ok')],
        interceptors: [rest.request.get(handler), rest.request.post(handler)]
      })
    );

    await engine.handleRequest(new Request('http://localhost/'));
    await engine.handleRequest(new Request('http://localhost/', { method: 'POST' }));

    expect(handler.mock.calls.map(([{ request }]) => request.method)).toEqual(['GET', 'POST']);
  });

  it('Should skip both interceptor phases when no route matches', async () => {
    const onRequest = vi.fn();
    const onResponse = vi.fn((response: Response) => response);
    const engine = createMockServer(
      mock(
        { interceptors: [http.request.all(onRequest), http.response.all(onResponse)] },
        { configs: [rest.get('/users', 'ok', { match: { queries: { page: '1' } } })] }
      )
    );

    for (const path of ['/missing', '/users?page=2']) {
      const response = await engine.handleRequest(new Request(`http://localhost${path}`));

      expect(response.status).toBe(404);
    }

    expect(onRequest).not.toHaveBeenCalled();
    expect(onResponse).not.toHaveBeenCalled();
  });

  it('Should share matched request fields and context in server, component, handler and response order', async () => {
    const observed: unknown[] = [];
    const handlerParams: unknown[] = [];
    const skipped = vi.fn();
    const engine = createMockServer(
      mock(
        {
          interceptors: [
            rest.request.get(skipped),
            graphql.request.query(skipped),
            http.request.all(
              async ({ request, cookies, body, params, queries, context, setDelay }) => {
                observed.push({
                  request,
                  user: request.headers.get('x-user'),
                  params,
                  queries,
                  body,
                  context: { ...context }
                });
                await setDelay(1);
                context.token = cookies.token;
              }
            )
          ]
        },
        {
          interceptors: [
            rest.request.all(({ context }) => {
              context.user = `user-${context.token}`;
            }),
            rest.request.post(({ context }) => {
              context.user = String(context.user).toUpperCase();
            }),
            http.response.all((response, { context }) => {
              response.headers.set('x-user', String(context.user));
              return response;
            })
          ],
          configs: [
            rest.post('/users/:id', (params) => {
              handlerParams.push(params);
              return Response.json({ user: params.context.user });
            })
          ]
        }
      )
    );

    for (const token of ['abc', 'xyz']) {
      const result = await engine.handleRequest(
        new Request('http://localhost/users/42?tag=one&tag=two', {
          method: 'POST',
          headers: {
            Cookie: `token=${token}`,
            'X-User': 'Jane',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ name: 'Jane' })
        })
      );

      expect(observed.at(-1)).toEqual({
        request: expect.any(Request),
        user: 'Jane',
        params: { id: '42' },
        queries: { tag: ['one', 'two'] },
        body: { name: 'Jane' },
        context: {}
      });
      expect(handlerParams.at(-1)).not.toHaveProperty('log');

      const user = `USER-${token.toUpperCase()}`;
      expect(result.headers.get('x-user')).toBe(user);
      expect(await result.json()).toEqual({ user });
    }

    expect(skipped).not.toHaveBeenCalled();
  });
});
