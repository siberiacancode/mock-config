import { describe, expectTypeOf, it } from 'vitest';

import type { Query, RestRequestArtifact } from '../../../index';

import { rest } from './rest';

describe('rest types', () => {
  it('Should type nested queries and prepared route responses', () => {
    const queries = { filter: { id: '3' }, tags: ['a', 'b'], rows: [{ id: '1' }] };
    expectTypeOf(queries).toExtend<Query>();
    rest.get(
      '/users',
      (params) => {
        expectTypeOf(params.queries).toEqualTypeOf<Query>();
        return Response.json(params.queries);
      },
      { match: { queries } }
    );
    expectTypeOf<RestRequestArtifact['data']>().returns.toEqualTypeOf<
      Promise<Response> | Response
    >();
  });

  it('Should type handler params with all typed fields', () => {
    rest.post<{
      body: { body: string };
      params: { params: string };
      queries: { queries: string };
      response: { response: string };
    }>('/users/:id', ({ request, body, params, queries, setCookie, clearCookie, attachment }) => {
      expectTypeOf(request).toEqualTypeOf<Request>();
      expectTypeOf(body).toEqualTypeOf<{ body: string }>();
      expectTypeOf(params).toEqualTypeOf<{ params: string }>();
      expectTypeOf(queries).toEqualTypeOf<{ queries: string }>();

      const response = Response.json({ response: 'value' });
      expectTypeOf(setCookie(response, 'key', 'value')).toEqualTypeOf<void>();
      expectTypeOf(clearCookie(response, 'key')).toEqualTypeOf<void>();
      expectTypeOf(attachment(response, 'users.csv')).toEqualTypeOf<void>();
      return response;
    });

    // @ts-expect-error handlers must return a Response
    rest.get('/users', () => ({ id: 1 }));
  });

  it('Should type inline responses and handlers with reserved config fields', () => {
    interface FileResponse {
      file: '/tmp/user.json';
    }

    interface PollingResponse {
      polling: [{ response: 'ordinary response data' }];
    }

    rest.get<{ response: FileResponse }>('/users/file-inline', {
      file: '/tmp/user.json'
    });

    rest.get<{ response: PollingResponse }>('/users/polling-inline', {
      polling: [{ response: 'ordinary response data' }]
    });

    rest.get<{ response: FileResponse }>('/users/file-handler', () =>
      Response.json({
        file: '/tmp/user.json'
      })
    );

    rest.get<{ response: PollingResponse }>('/users/polling-handler', () =>
      Response.json({
        polling: [{ response: 'ordinary response data' }]
      })
    );

    rest.get<{ response: PollingResponse }>('/users/polling-generator', function* () {
      yield Response.json({ polling: [{ response: 'ordinary response data' }] });
      return Promise.resolve(Response.json({ polling: [{ response: 'ordinary response data' }] }));
    });

    // @ts-expect-error generators must yield a Response
    rest.get('/invalid', function* () {
      yield { id: 1 };
      return new Response();
    });

    // @ts-expect-error polling handlers must return a Response
    rest.polling([{ handler: () => ({ id: 1 }) }]);

    rest.get('/users/file-config', rest.file('/tmp/user.json'));

    rest.get<{ response: string }>(
      '/users/polling-config',
      rest.polling([{ response: 'ordinary response data' }])
    );
  });
});
