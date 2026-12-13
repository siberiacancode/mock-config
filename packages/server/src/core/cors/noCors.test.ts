import { describe, expect, it } from 'vitest';

import { createMockServer, mock, rest } from '../../index';

describe('Default CORS', () => {
  it('Should send permissive default CORS headers for preflight requests', async () => {
    const engine = createMockServer(mock({ configs: [rest.get('/', 'ok')] }));

    const preflightHeaders = {
      'access-control-request-method': 'GET',
      'access-control-request-headers': '*',
      origin: 'https://test.com'
    };
    const response = await engine.handleRequest(
      new Request('http://localhost/', { method: 'OPTIONS', headers: preflightHeaders })
    );

    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': '*',
      'access-control-allow-credentials': 'true',
      'access-control-expose-headers': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,OPTIONS,PUT,PATCH,POST,DELETE',
      'access-control-max-age': '3600'
    });
    expect(response.status).toBe(204);
  });

  it('Should send permissive default CORS headers for ordinary requests', async () => {
    const engine = createMockServer(mock({ configs: [rest.get('/', 'ok')] }));

    const response = await engine.handleRequest(new Request('http://localhost/'));

    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': '*',
      'access-control-allow-credentials': 'true',
      'access-control-expose-headers': '*'
    });

    expect(response.headers.get('access-control-allow-headers')).toBeNull();
    expect(response.headers.get('access-control-allow-methods')).toBeNull();
    expect(response.headers.get('access-control-max-age')).toBeNull();
  });
});
