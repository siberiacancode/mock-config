import { describe, expect, it, vi } from 'vitest';

import { createMockServer, graphql, http, mock, rest } from '../../../../index';

describe('HTTP response interceptors', () => {
  it('Should reject an interceptor that returns plain data', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/', 'ok')],
        // @ts-expect-error ✅ important: JavaScript interceptors can return plain data.
        interceptors: [http.response.all(() => ({ status: 200 }))]
      })
    );

    await expect(engine.handleRequest(new Request('http://localhost/'))).rejects.toThrow(
      new TypeError('HTTP response interceptor must return a Response')
    );
  });

  it('Should skip response interceptors when the request is aborted during the route delay', async () => {
    const controller = new AbortController();
    const onResponse = vi.fn((response: Response) => response);
    const engine = createMockServer(
      mock({
        configs: [rest.get('/', 'ok', { delay: 1000 })],
        interceptors: [http.response.all(onResponse)]
      })
    );

    vi.useFakeTimers();
    try {
      const result = engine.handleRequest(
        new Request('http://localhost/', { signal: controller.signal })
      );

      await vi.advanceTimersByTimeAsync(500);
      controller.abort();

      await expect(result).rejects.toBe(controller.signal.reason);
      expect(onResponse).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Should allow an interceptor to attach a fetched response without losing its body', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/', () => fetch('data:text/plain,report'))],
        interceptors: [
          http.response.all((response, { attachment }) => {
            expect.assert(attachment);
            attachment(response, 'report.txt');
            return response;
          })
        ]
      })
    );

    const response = await engine.handleRequest(new Request('http://localhost/'));

    expect(response.headers.get('content-disposition')).toBe('attachment; filename="report.txt"');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toBe('report');
  });

  it('Should allow the next interceptor to set headers and cookies on a redirect', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.get('/', 'ok')],
        interceptors: [
          http.response.all(() => Response.redirect('https://example.com/login')),
          http.response.all((response, { setCookie }) => {
            response.headers.set('X-Mock', 'true');
            setCookie(response, 'token', 'abc');
            return response;
          })
        ]
      })
    );

    const response = await engine.handleRequest(new Request('http://localhost/'));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://example.com/login');
    expect(response.headers.get('x-mock')).toBe('true');
    expect(response.headers.get('set-cookie')).toBe('token=abc; Path=/');
  });

  it('Should pass a replacement Response from the component to the server and client', async () => {
    let originalHeader: string | null = null;
    let originalBody: unknown;
    let serverInput: unknown;
    const replacement = Response.json({ error: 'Unauthorized' }, { status: 401 });
    const skipped = vi.fn();
    const engine = createMockServer(
      mock(
        {
          interceptors: [
            rest.response.post(skipped),
            graphql.response.query(skipped),
            http.response.all(
              (response, { cookies, setCookie, clearCookie, request, params, queries, match }) => {
                expect.assert(params);
                serverInput = {
                  status: response.status,
                  contentType: response.headers.get('content-type'),
                  testHeader: request.headers.get('x-test'),
                  id: params.id,
                  page: queries.page,
                  match
                };
                response.headers.set('X-Mock', 'true');
                setCookie(response, 'token', `${cookies.token}-new`, { httpOnly: true });
                clearCookie(response, 'old');
                return response;
              }
            )
          ]
        },
        {
          interceptors: [
            rest.response.all((response) => {
              response.headers.set('X-Original', 'true');
              return response;
            }),
            rest.response.get(async (response) => {
              originalHeader = response.headers.get('X-Original');
              originalBody = await response.json();
              return replacement;
            })
          ],
          configs: [rest.get('/users/:id', { name: 'John' }, { match: { queries: { page: '1' } } })]
        }
      )
    );

    const result = await engine.handleRequest(
      new Request('http://localhost/users/42?page=1', {
        headers: { Cookie: 'token=abc', 'X-Test': '42' }
      })
    );

    expect(originalHeader).toBe('true');
    expect(originalBody).toEqual({ name: 'John' });
    expect(serverInput).toEqual({
      status: 401,
      contentType: 'application/json',
      testHeader: '42',
      id: '42',
      page: '1',
      match: { queries: { page: '1' } }
    });
    expect(skipped).not.toHaveBeenCalled();
    expect(result.status).toBe(401);
    expect(await result.json()).toEqual({ error: 'Unauthorized' });
    expect(result.headers.get('x-original')).toBeNull();
    expect(result.headers.get('x-mock')).toBe('true');
    expect(result.headers.getSetCookie()).toEqual([
      'token=abc-new; Path=/; HttpOnly',
      'old=; Max-Age=0; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    ]);
  });
});
