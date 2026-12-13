import { describe, expect, it } from 'vitest';

import { graphqlRequestConfigSchema } from './graphqlRequestConfigSchema';

describe('graphqlRequestConfigSchema', () => {
  const config = { kind: 'graphql', operationType: 'query', identifier: 'GetUser' };

  it('Should require data and reject nested routes, config and entities', () => {
    for (const invalid of [
      {},
      { data: {}, routes: [{ data: {} }] },
      { data: {}, config: {} },
      { data: {}, entities: {} }
    ]) {
      expect(graphqlRequestConfigSchema.safeParse({ ...config, ...invalid }).success).toBe(false);
    }
  });

  it('Should accept response objects and handlers with match', () => {
    for (const data of [{}, () => Response.json({ data: { ok: true } })]) {
      expect(
        graphqlRequestConfigSchema.safeParse({ ...config, data, match: { variables: { id: 1 } } })
          .success
      ).toBe(true);
    }
  });
});
