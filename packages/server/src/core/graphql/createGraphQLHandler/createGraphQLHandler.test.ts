import { parse } from 'graphql';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { nodeAdapter } from '@/server';

import { createMockServer, exists, graphql, http, mock, rest } from '../../../index';

vi.mock(import('graphql'), async (importOriginal) => {
  const graphql = await importOriginal();
  return { ...graphql, parse: vi.fn(graphql.parse) };
});

const query = 'query GetUsers { users { name } }';
const result = { data: { users: [{ name: 'John' }] } };

describe('GraphQL over HTTP', () => {
  it.each([
    'query GetUsers{users{name}}',
    /^query GetUsers\{users\{name\}\}$/,
    'GetUsers',
    /^GetUsers$/g,
    'users',
    /^users$/
  ])('Should match %s', async (identifier) => {
    const server = nodeAdapter(
      createMockServer(mock({ configs: [graphql.query(identifier, result)] }))
    );

    await request(server)
      .get('/')
      .query({ query, operationName: '' })
      .set('Accept', 'application/graphql-response+json, application/json;q=0.8')
      .expect('Content-Type', 'application/graphql-response+json')
      .expect('Cache-Control', 'no-cache')
      .expect(200, result);
    await request(server)
      .post('/')
      .set('Accept', 'application/graphql-response+json; charset=UTF-8')
      .send({ query })
      .expect('Content-Type', 'application/graphql-response+json; charset=utf-8')
      .expect('Cache-Control', 'no-cache')
      .expect(200, result);
  });

  it('Should prepare configured documents once and parse once per request across candidates', async () => {
    vi.mocked(parse).mockClear();
    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            graphql.query(query, { data: { page: 1 } }, { match: { queries: { page: '1' } } }),
            graphql.query('query GetUsers { users { id } }', { data: {} }),
            graphql.query('GetUsers', result)
          ]
        })
      )
    );
    expect(parse).toHaveBeenCalledTimes(2);

    await request(server).post('/').send({ query }).expect(200, result);
    expect(parse).toHaveBeenCalledTimes(3);
    await request(server).get('/').query({ query }).expect(200, result);
    expect(parse).toHaveBeenCalledTimes(4);
  });

  it('Should select GET and POST operations and preserve the original Fetch request', async () => {
    const document = 'mutation Update { update } query GetUser { user }';
    const onMutation = vi.fn();
    const server = nodeAdapter(
      createMockServer(
        mock(
          { baseUrl: '/api' },
          {
            baseUrl: '/graphql',
            configs: [
              graphql.query('GetUser', ({ request, variables, body, queries }) =>
                Response.json({
                  data: {
                    id: variables.id,
                    method: request.method,
                    page: queries.page,
                    empty: body === undefined
                  }
                })
              ),
              graphql.mutation('Update', ({ request, body, variables }) => {
                onMutation(request, body);
                return Response.json(
                  { data: { id: variables.id, operation: body.operationName } },
                  { status: 201 }
                );
              }),
              rest.get('/health', { ok: true })
            ]
          }
        )
      )
    );

    await request(server)
      .get('/api/graphql/')
      .query({ query: document, operationName: 'GetUser', variables: '{"id":7}', page: '1' })
      .expect(200, { data: { id: 7, method: 'GET', page: '1', empty: true } });
    const mutation = await request(server)
      .post('/api/graphql')
      .set('Accept', 'application/graphql-response+json')
      .expect('Content-Type', 'application/json')
      .send({ query: document, operationName: 'Update', variables: { id: 8 } })
      .expect(201, { data: { id: 8, operation: 'Update' } });
    const [originalRequest, body] = onMutation.mock.calls[0];
    expect(await originalRequest.json()).toStrictEqual(body);
    expect(mutation.headers['cache-control']).toBeUndefined();

    await request(server).get('/api/graphql/health').expect(200, { ok: true });
    await request(server).get('/other').query({ query: document }).expect(404);
    await request(server).post('/other').type('json').send('{').expect(404);
  });

  it('Should keep REST requests on a shared path and skip unsupported methods', async () => {
    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            graphql.query('GetUsers', result),
            rest.post('/', { ok: true }),
            rest.get('/', { search: true }, { match: { queries: { term: 'search' } } })
          ]
        })
      )
    );

    await request(server).post('/').send({ id: 1 }).expect(200, { ok: true });
    await request(server).post('/').send({ query: 'search' }).expect(400);
    await request(server).get('/').query({ term: 'search' }).expect(200, { search: true });
    await request(server).get('/').expect(404);
    const invalid = await request(server).get('/').query({ query: '{' }).expect(400);
    expect(invalid.body).toEqual({ errors: [{ message: expect.any(String) }] });
    await request(server).post('/').send({ query, operationName: 'Missing' }).expect(400);
    await request(server).post('/').send({ query, variables: [] }).expect(400);
    await request(server).post('/').send({ query }).expect(200, result);
    await request(server).put('/').send({ query }).expect(404);
    await request(server).get('/').query({ query: '{ missing }' }).expect(404);
  });

  it('Should report invalid requests, GET mutations and handler exceptions as GraphQL errors', async () => {
    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            graphql.query('GetUsers', () => {
              throw new Error('Failed to load users');
            }),
            graphql.mutation('Update', result)
          ]
        })
      )
    );
    const document = `${query} mutation Update { update }`;

    for (const input of [
      {},
      { query: '{' },
      { query, variables: '{' },
      { query: document },
      { query, operationName: 'Unknown' }
    ]) {
      const response = await request(server).get('/').query(input).expect(400);
      expect(response.body).toEqual({ errors: [{ message: expect.any(String) }] });
    }
    await request(server).post('/').send({ query, operationName: '' }).expect(400);
    const invalid = await request(server).post('/').type('json').send('{').expect(400);
    expect(invalid.body).toEqual({ errors: [{ message: expect.any(String) }] });
    const mutation = await request(server)
      .get('/')
      .query({ query: document, operationName: 'Update' })
      .set('Accept', 'application/graphql-response+json')
      .expect('Content-Type', 'application/graphql-response+json')
      .expect('Allow', 'POST')
      .expect(405);
    expect(mutation.body).toEqual({ errors: [{ message: expect.any(String) }] });
    await request(server)
      .post('/')
      .send({ query })
      .expect(500, { errors: [{ message: 'Failed to load users' }] });
  });

  it('Should propagate cancellation during a handler delay', async () => {
    const controller = new AbortController();
    const reason = new Error('Request cancelled');
    const engine = createMockServer(
      mock({
        configs: [
          graphql.query('GetUsers', async ({ setDelay }) => {
            const delay = setDelay(1000);
            controller.abort(reason);
            await delay;
            return Response.json(result);
          })
        ]
      })
    );

    const url = new URL('http://localhost/');
    url.searchParams.set('query', query);
    await expect(
      engine.handleRequest(new Request(url, { signal: controller.signal }))
    ).rejects.toBe(reason);
  });

  it('Should match nested variables, cookies, headers and queries in descending specificity order', async () => {
    const onMatch = vi.fn();
    const match = {
      headers: { 'X-User': 'John' },
      queries: { page: '1' },
      cookies: { token: 'abc' },
      variables: { 'filter.active': true }
    };
    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            graphql.query('GetUsers', { data: {} }),
            graphql.query(
              'GetUsers',
              { data: { users: [] } },
              { match: { headers: match.headers } }
            ),
            graphql.query(
              'GetUsers',
              { data: { present: true } },
              { match: { variables: exists() } }
            ),
            graphql.query(
              'GetUsers',
              (params) => {
                onMatch(params);
                const response = Response.json(result);
                response.headers.set('X-User', params.request.headers.get('x-user')!);
                params.clearCookie(response, 'token');
                params.setCookie(response, 'previous', params.cookies.token!);
                return response;
              },
              { match }
            )
          ]
        })
      )
    );

    await request(server)
      .post('/')
      .set('Cookie', 'token=abc')
      .set('x-user', 'John')
      .query({ page: '1' })
      .send({ query, variables: { filter: { active: false } } })
      .expect(200, { data: { users: [] } });
    await request(server).post('/').send({ query }).expect(200, { data: {} });
    await request(server).get('/').query({ query }).expect(200, { data: {} });
    await request(server)
      .post('/')
      .send({ query, variables: {} })
      .expect(200, { data: { present: true } });

    const variables = { filter: { active: true } };
    for (const call of [
      request(server)
        .get('/')
        .query({ query, variables: JSON.stringify(variables) }),
      request(server).post('/').send({ query, variables })
    ]) {
      onMatch.mockClear();
      const response = await call
        .set('Cookie', 'token=abc')
        .set('x-user', 'John')
        .query({ page: '1', extra: 'ok' })
        .expect('X-User', 'John')
        .expect(200, result);

      const [params] = onMatch.mock.calls[0];
      expect(params).not.toHaveProperty('params');
      expect(params).not.toHaveProperty('attachment');
      expect(params.match).toEqual(match);
      expect(response.headers['set-cookie']).toEqual([
        'token=; Max-Age=0; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
        'previous=abc; Path=/'
      ]);
    }
  });

  it('Should respect status and delay settings and handler delays', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          graphql.query('GetUsers', result, { status: 500, delay: 30 }),
          graphql.mutation('Update', async ({ setDelay }) => {
            await setDelay(30);
            return Response.json(result);
          })
        ]
      })
    );

    vi.useFakeTimers();
    try {
      const resolved = vi.fn((response: Response) => response);
      const get = new Request(`http://localhost/?${new URLSearchParams({ query })}`);
      const post = new Request('http://localhost/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'mutation Update { update }' })
      });
      const reading = engine.handleRequest(get).then(resolved);
      const updating = engine.handleRequest(post).then(resolved);

      await vi.advanceTimersByTimeAsync(29);
      expect(resolved).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(resolved).toHaveBeenCalledTimes(2);

      const [queryResponse, mutationResponse] = await Promise.all([reading, updating]);
      expect(queryResponse.status).toBe(500);
      expect(await queryResponse.json()).toStrictEqual(result);
      expect(mutationResponse.status).toBe(200);
      expect(await mutationResponse.json()).toStrictEqual(result);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Should run HTTP and query interceptors in order and share context with the handler', async () => {
    const order: string[] = [];
    const skipped = vi.fn();
    const server = nodeAdapter(
      createMockServer(
        mock(
          {
            interceptors: [
              http.request.all(({ context }) => {
                order.push('server request');
                context.user = 'John';
              }),
              graphql.request.mutation(skipped),
              graphql.response.mutation(skipped),
              http.response.all((response) => {
                order.push('server response');
                return response;
              })
            ]
          },
          {
            interceptors: [
              graphql.request.all(() => {
                order.push('all requests');
              }),
              graphql.request.query(() => {
                order.push('query request');
              }),
              graphql.response.query((response) => {
                order.push('query response');
                return response;
              }),
              graphql.response.all((response) => {
                order.push('all responses');
                return response;
              })
            ],
            configs: [
              graphql.query('GetUsers', ({ context }) => {
                order.push('handler');
                return Response.json({ data: { user: context.user } });
              })
            ]
          }
        )
      )
    );

    await request(server)
      .post('/')
      .send({ query })
      .expect(200, { data: { user: 'John' } });

    expect(order).toEqual([
      'server request',
      'all requests',
      'query request',
      'handler',
      'query response',
      'all responses',
      'server response'
    ]);
    expect(skipped).not.toHaveBeenCalled();
  });

  it('Should pass parsed fields to query interceptors and the request logger', async () => {
    const variables = { id: 2 };
    const onRequest = vi.fn();
    const onResponse = vi.fn();
    let logged: unknown;
    const server = nodeAdapter(
      createMockServer(
        mock({
          interceptors: [
            graphql.request.all(({ log }) => {
              logged = log({
                options: { graphQLOperationName: true, graphQLQuery: true, variables: true },
                rewrite: () => {}
              });
            }),
            graphql.request.query(onRequest),
            graphql.response.query((response, params) => {
              onResponse(params);
              return response;
            })
          ],
          configs: [graphql.query('GetUsers', result)]
        })
      )
    );

    await request(server).post('/').send({ query, variables }).expect(200, result);

    expect(logged).toEqual({ graphQLOperationName: 'GetUsers', graphQLQuery: query, variables });
    const [requestParams] = onRequest.mock.calls[0];
    expect(requestParams).toMatchObject({ operationName: 'GetUsers', query, variables });
    expect(requestParams).not.toHaveProperty('params');

    const [responseParams] = onResponse.mock.calls[0];
    expect(responseParams).toMatchObject({ operationName: 'GetUsers', query, variables });
    expect(responseParams).not.toHaveProperty('attachment');
    expect(responseParams).not.toHaveProperty('params');
  });

  it('Should send the replacement response with cookies and CORS headers', async () => {
    const server = nodeAdapter(
      createMockServer(
        mock(
          { cors: { origin: 'https://example.com' } },
          {
            interceptors: [
              graphql.response.query(async (response, params) => {
                const replacement = Response.json({
                  ...(await response.json()),
                  operation: params.operationName
                });
                params.setCookie(replacement, 'token', 'new');
                return replacement;
              })
            ],
            configs: [graphql.query('GetUsers', result)]
          }
        )
      )
    );

    const response = await request(server)
      .post('/')
      .set('Origin', 'https://example.com')
      .send({ query })
      .expect(200, { ...result, operation: 'GetUsers' });

    expect(response.headers['access-control-allow-origin']).toBe('https://example.com');
    expect(response.headers['set-cookie']).toEqual(['token=new; Path=/']);
  });
});
