import { describe, expect, expectTypeOf, it } from 'vitest';

import { equals, mock, rest } from '../../index';
import { createMockServer } from './createMockServer';

describe('createMockServer', () => {
  it('Should select the most specific matching route under both base URLs', async () => {
    const engine = createMockServer(
      mock(
        { baseUrl: '/api' },
        {
          baseUrl: '/v1',
          configs: [
            rest.get('/users/*', 'wildcard'),
            rest.get('/users/:id', 'parameter'),
            rest.get('/users/me', 'default'),
            rest.get('/users/me', 'user', { match: { cookies: { role: 'user' } } }),
            rest.get('/users/me', 'admin', {
              match: { cookies: { role: 'user' }, headers: { 'X-Admin': equals('yes') } }
            }),
            rest.get(/^\/groups\/\d+$/, 'group')
          ]
        }
      )
    );

    const url = 'http://localhost/api/v1/users/me';

    const admin = await engine.handleRequest(
      new Request(url, { headers: { cookie: 'role=user', 'x-admin': 'yes' } })
    );

    expect(await admin.json()).toBe('admin');

    const user = await engine.handleRequest(new Request(url, { headers: { cookie: 'role=user' } }));

    expect(await user.json()).toBe('user');

    const fallback = await engine.handleRequest(new Request(url));

    expect(await fallback.json()).toBe('default');

    const group = await engine.handleRequest(new Request('http://localhost/api/v1/groups/1'));

    expect(await group.json()).toBe('group');
  });

  it('Should pass the original Request, parsed values and matched conditions to the handler', async () => {
    const match = { params: { id: 'a b' }, body: { name: 'John' }, queries: { tag: ['a', 'b'] } };
    const request = new Request('http://localhost/users/a%20b?tag=a&tag=b', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'token=abc%3D' },
      body: JSON.stringify(match.body)
    });
    const response = new Response('created', { status: 201 });
    const engine = createMockServer(
      mock({
        configs: [
          rest.post(
            '/users/:id',
            async ({ request: original, body, params, queries, cookies, match: conditions }) => {
              expect(original).toBe(request);
              expect(await original.json()).toEqual(match.body);

              expect(body).toEqual(match.body);
              expect(params).toEqual(match.params);
              expect(queries).toEqual(match.queries);
              expect(cookies.token).toBe('abc=');

              expect(conditions).toEqual(match);

              return response;
            },
            { match }
          )
        ]
      })
    );

    const result = engine.handleRequest(request);

    expectTypeOf(result).toEqualTypeOf<Promise<Response>>();
    const actual = await result;
    expect(actual).not.toBe(response);
    expect(actual.status).toBe(201);
    expect(await actual.text()).toBe('created');
    expect(actual.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.has('access-control-allow-origin')).toBe(false);
  });

  it('Should isolate context and changes to a discarded response', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/', ({ context, setCookie, attachment }) => {
            expect(context).toEqual({});
            context.visited = true;

            const discarded = new Response();
            setCookie(discarded, 'id', '1');
            attachment(discarded, 'users.csv');

            return new Response(null, { status: 204 });
          })
        ]
      })
    );

    const responses = await Promise.all([
      engine.handleRequest(new Request('http://localhost')),
      engine.handleRequest(new Request('http://localhost'))
    ]);

    for (const response of responses) {
      expect(response.status).toBe(204);
      expect(response.headers.has('set-cookie')).toBe(false);
      expect(response.headers.has('content-disposition')).toBe(false);
    }
  });
});
