import { describe, expect, it, vi } from 'vitest';

import { createMockServer, http, mock, rest } from '../../../index';
import { callRequestLogger } from '../callRequestLogger/callRequestLogger';
import { callResponseLogger } from './callResponseLogger';

describe('callResponseLogger', () => {
  const meta = { type: 'rest', method: 'post', id: 1, timestamp: 1735623296789 } as const;
  const requestFields = {
    request: new Request('http://host/api/rest/posts/2', { method: 'POST' }),
    cookies: { token: 'token' },
    queries: {},
    params: {}
  };

  const createResponse = () => Response.json({ key: 'value' });

  it('Should log default tokens if logger or tokens was not provided', async () => {
    vi.spyOn(Date, 'now').mockImplementation(() => 1735623296789);

    const consoleDir = vi.spyOn(console, 'dir');

    await callResponseLogger({ meta, requestFields, response: createResponse() });

    expect(consoleDir.mock.lastCall).toStrictEqual([
      {
        type: 'response',
        id: 1,
        timestamp: '31.12.2024, 12:34:56,789',
        method: 'POST',
        url: 'http://host/api/rest/posts/2',
        statusCode: 200,
        data: { key: 'value' }
      },
      { depth: null }
    ]);

    await callResponseLogger({ logger: {}, meta, requestFields, response: createResponse() });

    expect(consoleDir.mock.lastCall).toStrictEqual([
      {
        type: 'response',
        id: 1,
        timestamp: '31.12.2024, 12:34:56,789',
        method: 'POST',
        url: 'http://host/api/rest/posts/2',
        statusCode: 200,
        data: { key: 'value' }
      },
      { depth: null }
    ]);
  });

  it('Should call rewrite function with unformatted tokens instead of default console.dir if provided', async () => {
    vi.spyOn(Date, 'now').mockImplementation(() => 1735623296789);

    const consoleDir = vi.spyOn(console, 'dir');
    const rewrite = vi.fn();

    await callResponseLogger({
      logger: { rewrite },
      meta,
      requestFields,
      response: createResponse()
    });

    expect(consoleDir).toBeCalledTimes(0);
    expect(rewrite).toBeCalledTimes(1);
    expect(rewrite.mock.lastCall).toStrictEqual([
      {
        type: 'response',
        id: 1,
        timestamp: 1735623296789,
        method: 'post',
        url: 'http://host/api/rest/posts/2',
        statusCode: 200,
        data: { key: 'value' }
      }
    ]);
  });

  it.each([
    { type: 'text/plain', body: '123', expected: '123' },
    { type: 'application/json', body: '{invalid', expected: '{invalid' },
    {
      type: 'application/problem+json; charset=utf-8',
      body: '{"status":400}',
      expected: { status: 400 }
    }
  ])('Should log $type without consuming the response', async ({ type, body, expected }) => {
    const response = new Response(body, { headers: { 'Content-Type': type } });

    const tokens = await callResponseLogger({
      meta,
      requestFields,
      response,
      logger: { rewrite: vi.fn() }
    });

    expect(tokens.data).toStrictEqual(expected);
    expect(await response.text()).toBe(body);
  });

  it('Should log a 204 response without body data', async () => {
    const tokens = await callResponseLogger({
      meta,
      requestFields,
      response: new Response(null, { status: 204 }),
      logger: { rewrite: vi.fn() }
    });

    expect(tokens.statusCode).toBe(204);
    expect(tokens.data).toBeUndefined();
  });

  it('Should finish logging an open stream when data is disabled', async () => {
    const response = new Response(new ReadableStream());

    const tokens = await callResponseLogger({
      meta,
      requestFields,
      response,
      logger: { options: { statusCode: true, data: false }, rewrite: vi.fn() }
    });

    expect(tokens).toStrictEqual({ statusCode: 200 });
    expect(response.bodyUsed).toBe(false);
  });

  it('Should include selected GraphQL operation fields in both logs', async () => {
    const query = 'query User($id: ID!) { user(id: $id) { name } }';
    const input = {
      meta: {
        type: 'graphql',
        id: 1,
        timestamp: 1735623296789,
        operationType: 'query',
        operationName: 'User',
        query,
        variables: { id: '42' }
      } as const,
      requestFields,
      logger: {
        options: {
          apiType: true,
          graphQLOperationType: true,
          graphQLOperationName: true,
          graphQLQuery: true,
          variables: true
        },
        rewrite: vi.fn()
      }
    };

    const requestTokens = callRequestLogger(input);
    const responseTokens = await callResponseLogger({ ...input, response: createResponse() });

    const expected = {
      apiType: 'graphql',
      graphQLOperationType: 'query',
      graphQLOperationName: 'User',
      graphQLQuery: query,
      variables: { id: '42' }
    };
    expect(requestTokens).toStrictEqual(expected);
    expect(responseTokens).toStrictEqual(expected);
  });

  it.each([
    ['Content-Type', 'Text/Event-Stream; charset=utf-8'],
    ['Content-Disposition', 'attachment; filename="report.csv"']
  ])('Should skip the body when logging %s %s', async (name, value) => {
    const response = new Response(new ReadableStream(), { headers: { [name]: value } });

    const tokens = await callResponseLogger({
      meta,
      requestFields,
      response,
      logger: { rewrite: vi.fn() }
    });

    expect(tokens.statusCode).toBe(200);
    expect(tokens.data).toBeUndefined();
    expect(response.bodyUsed).toBe(false);
  });

  it('Should return logged tokens', async () => {
    vi.spyOn(Date, 'now').mockImplementation(() => 1735623296789);

    const rewrite = vi.fn();

    expect(
      await callResponseLogger({ meta, requestFields, response: createResponse() })
    ).toStrictEqual({
      type: 'response',
      id: 1,
      timestamp: 1735623296789,
      method: 'post',
      url: 'http://host/api/rest/posts/2',
      statusCode: 200,
      data: { key: 'value' }
    });

    expect(
      await callResponseLogger({
        logger: { rewrite },
        meta,
        requestFields,
        response: createResponse()
      })
    ).toStrictEqual({
      type: 'response',
      id: 1,
      timestamp: 1735623296789,
      method: 'post',
      url: 'http://host/api/rest/posts/2',
      statusCode: 200,
      data: { key: 'value' }
    });
  });
});

describe('HTTP interceptor logging', () => {
  it('Should log prepared request fields and the replaced response without consuming it', async () => {
    const requestLog = vi.fn();
    const responseLog = vi.fn();
    const engine = createMockServer(
      mock({
        configs: [rest.post('/posts/:id', { original: true })],
        interceptors: [
          http.request.all(({ log }) => {
            log({
              options: {
                id: true,
                body: true,
                params: true,
                queries: true,
                cookies: true,
                headers: { 'x-user': true }
              },
              rewrite: requestLog
            });
          }),
          rest.response.post(() => Response.json({ created: true }, { status: 201 })),
          http.response.all(async (response, { log }) => {
            await log({ rewrite: responseLog });
            return response;
          })
        ]
      })
    );

    const result = await engine.handleRequest(
      new Request('http://localhost/posts/2?tag=a&tag=b', {
        method: 'POST',
        headers: { 'X-User': 'Jane', Cookie: 'token=abc', 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Jane' })
      })
    );

    expect(requestLog).toHaveBeenCalledWith({
      id: expect.any(Number),
      body: { name: 'Jane' },
      params: { id: '2' },
      queries: { tag: ['a', 'b'] },
      cookies: { token: 'abc' },
      headers: { 'x-user': 'Jane' }
    });
    expect(responseLog).toHaveBeenCalledWith({
      id: requestLog.mock.calls[0][0].id,
      timestamp: expect.any(Number),
      method: 'post',
      type: 'response',
      url: expect.stringContaining('/posts/2?tag=a&tag=b'),
      statusCode: 201,
      data: { created: true }
    });
    expect(result.status).toBe(201);
    expect(await result.json()).toEqual({ created: true });
  });
});
