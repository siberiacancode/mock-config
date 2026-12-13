import { describe, expect, it } from 'vitest';

import type { GraphqlTransportWsRouteConfig } from '@/utils/types';

import { calculateGraphqlTransportWsRouteConfigWeight } from './calculateGraphqlTransportWsRouteConfigWeight';

describe('calculateGraphqlTransportWsRouteConfigWeight', () => {
  it('Should return 0 without variable conditions', () => {
    const config: GraphqlTransportWsRouteConfig = { data: {} };
    expect(calculateGraphqlTransportWsRouteConfigWeight(config)).toBe(0);
  });

  it('Should count specified variable keys', () => {
    expect(
      calculateGraphqlTransportWsRouteConfigWeight({
        data: {},
        entities: {
          variables: { key: 'value' }
        }
      })
    ).toBe(1);
  });
});
