import { describe, expect, it } from 'vitest';

import { graphqlSubscriptionRequestConfigSchema } from './graphqlSubscriptionConfigSchema';

describe('graphqlSubscriptionRequestConfigSchema', () => {
  const config = {
    kind: 'graphql-subscription',
    identifier: 'Users',
    operationType: 'subscription',
    data: {}
  };

  it('Should accept variables and delay on a flat subscription', () => {
    expect(
      graphqlSubscriptionRequestConfigSchema.safeParse({
        ...config,
        match: { variables: { room: 'general' } },
        settings: { delay: 100 }
      }).success
    ).toBe(true);
  });

  it.each([{ data: undefined }, { settings: { status: 200 } }, { routes: [] }, { entities: {} }])(
    'Should reject invalid subscription config %o',
    (invalid) => {
      expect(
        graphqlSubscriptionRequestConfigSchema.safeParse({ ...config, ...invalid }).success
      ).toBe(false);
    }
  );
});
