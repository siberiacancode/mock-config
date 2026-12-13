import { describe, expect, it, vi } from 'vitest';

import { graphqlRequestConfigSchema } from '../../../utils/validate';
import { graphqlSubscriptionRequestConfigSchema } from '../../../utils/validate/graphqlSubscriptionConfigSchema/graphqlSubscriptionConfigSchema';
import { graphql } from './graphql';

describe('graphql', () => {
  it('Should build config for response', () => {
    const result = graphql.query('GetUsers', { data: { ok: true } });

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: { data: { ok: true } },
      match: {},
      settings: {}
    });
  });

  it('Should treat an unbranded polling key as inline response data', () => {
    const response = {
      data: { ok: true },
      polling: [{ response: { data: { ok: 'ordinary response data' } } }]
    };
    const result = graphql.query('GetUsers', response);

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: response,
      match: {},
      settings: {}
    });
  });

  it('Should build config for handler', () => {
    const handler = vi.fn().mockResolvedValue(Response.json({ data: { ok: true } }));
    const result = graphql.query('GetUsers', handler);

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: handler,
      match: {},
      settings: {}
    });
  });

  it('Should build config for polling', () => {
    const polling = graphql.polling([
      { handler: () => Response.json({ data: { ok: 'handler' } }), time: 100 },
      { response: { data: { ok: 'response' } }, time: 200 }
    ]);

    expect(graphql.query('GetUsers', polling)).toStrictEqual({
      kind: 'graphql',
      identifier: 'GetUsers',
      operationType: 'query',
      data: polling,
      match: {},
      settings: {}
    });
  });

  it('Should reject malformed polling items when building the config', () => {
    for (const item of [{}, { handler: 1 }, { response: null }, { response: [] }]) {
      expect(() => graphql.polling([item as never])).toThrow(TypeError);
    }
  });

  it('Should build config for generator resolver', () => {
    const handler = function* () {
      yield Response.json({ data: { count: 1 } });
      return Response.json({ data: { count: 2 } });
    };
    const result = graphql.query('GetUsers', handler);

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: handler,
      match: {},
      settings: {}
    });
  });

  it('Should keep subscription routes separate from HTTP operations', () => {
    expect(graphql.subscription('GetUsers', { data: { ok: true } })).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'subscription',
      routes: [{ data: { data: { ok: true } }, entities: {}, settings: {} }]
    });
    expect(graphql.mutation('Update', { data: { ok: true } })).toStrictEqual({
      kind: 'graphql',
      identifier: 'Update',
      operationType: 'mutation',
      data: { data: { ok: true } },
      match: {},
      settings: {}
    });
  });

  it('Should build request configs that pass validation', () => {
    expect(
      graphqlRequestConfigSchema.safeParse(graphql.query('GetUsers', { data: { ok: true } }))
        .success
    ).toBe(true);
    expect(
      graphqlRequestConfigSchema.safeParse(graphql.mutation('GetUsers', { data: { ok: true } }))
        .success
    ).toBe(true);
    expect(
      graphqlSubscriptionRequestConfigSchema.safeParse(
        graphql.subscription('GetUsers', { data: { ok: true } })
      ).success
    ).toBe(true);
    expect(
      graphqlSubscriptionRequestConfigSchema.safeParse(
        graphql.subscription('GetUsers', { data: { ok: true } }, { delay: 100 })
      ).success
    ).toBe(true);
  });

  it('Should keep provided settings for request', () => {
    const result = graphql.query('GetUsers', { data: { ok: true } }, { delay: 150, status: 200 });

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: { data: { ok: true } },
      match: {},
      settings: { delay: 150, status: 200 }
    });
  });

  it('Should use match from settings', () => {
    const result = graphql.query(
      'GetUsers',
      { data: { ok: true } },
      {
        delay: 150,
        match: {
          headers: {
            key: 'value'
          }
        },
        status: 200
      }
    );

    expect(result).toStrictEqual({
      identifier: 'GetUsers',
      operationType: 'query',
      kind: 'graphql',
      data: { data: { ok: true } },
      match: {
        headers: {
          key: 'value'
        }
      },
      settings: { delay: 150, status: 200 }
    });
  });
});
