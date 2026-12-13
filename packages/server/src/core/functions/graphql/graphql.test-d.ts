import { describe, expectTypeOf, it } from 'vitest';

import { graphql } from './graphql';

describe('graphql types', () => {
  it('Should type handler params with all typed fields', () => {
    graphql.query<{
      body: { body: string };
      variables: { id: string };
      queries: { queries: string };
      response: { data: { response: string } };
    }>('GetUsers', (params) => {
      expectTypeOf(params.request).toEqualTypeOf<Request>();
      expectTypeOf(params.body).toEqualTypeOf<{ body: string }>();
      expectTypeOf(params.variables).toEqualTypeOf<{ id: string }>();
      expectTypeOf(params.queries).toEqualTypeOf<{ queries: string }>();
      expectTypeOf(params).not.toHaveProperty('params');
      expectTypeOf(params).not.toHaveProperty('attachment');
      return Response.json({ data: { response: 'value' } });
    });

    graphql.response.query((response, params) => {
      expectTypeOf(params.operationName).toEqualTypeOf<string | undefined>();
      expectTypeOf(params.query).toEqualTypeOf<string>();
      expectTypeOf(params).not.toHaveProperty('attachment');
      expectTypeOf(params).not.toHaveProperty('params');
      return response;
    });
  });

  it('Should type inline responses and handlers with reserved config fields', () => {
    interface PollingResponse {
      data: { response: 'ordinary response data' };
      polling: [{ response: { data: { response: 'polling config-like data' } } }];
    }

    graphql.query<{ response: PollingResponse }>('GetUsers', {
      data: { response: 'ordinary response data' },
      polling: [{ response: { data: { response: 'polling config-like data' } } }]
    });

    graphql.query<{ response: PollingResponse }>('GetUsers', () =>
      Response.json({
        data: { response: 'ordinary response data' },
        polling: [{ response: { data: { response: 'polling config-like data' } } }]
      })
    );

    graphql.query<{ response: PollingResponse }>('GetUsers', function* () {
      yield Response.json({
        data: { response: 'ordinary response data' },
        polling: [{ response: { data: { response: 'polling config-like data' } } }]
      });

      return Response.json({
        data: { response: 'ordinary response data' },
        polling: [{ response: { data: { response: 'polling config-like data' } } }]
      });
    });

    graphql.query<{ response: PollingResponse }>(
      'GetUsers',
      graphql.polling([
        {
          response: {
            data: { response: 'ordinary response data' },
            polling: [{ response: { data: { response: 'polling config-like data' } } }]
          }
        },
        {
          handler: () =>
            Response.json({
              data: { response: 'ordinary response data' },
              polling: [{ response: { data: { response: 'polling config-like data' } } }]
            })
        }
      ])
    );
  });
});
