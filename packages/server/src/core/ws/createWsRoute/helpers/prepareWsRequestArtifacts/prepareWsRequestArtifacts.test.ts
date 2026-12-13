import { describe, expect, it } from 'vitest';

import type { GraphqlTransportWsRequestArtifact } from '@/utils/types';

import { prepareWsRequestArtifacts } from './prepareWsRequestArtifacts';

const makeArtifact = (
  overrides: Partial<GraphqlTransportWsRequestArtifact>
): GraphqlTransportWsRequestArtifact =>
  ({
    baseUrl: '',
    type: 'graphql-ws',
    operationType: 'subscription',
    identifier: 'Subscription',
    config: { data: { ok: true } },
    weight: 0,
    ...overrides
  }) as GraphqlTransportWsRequestArtifact;

describe('prepareWsRequestArtifacts', () => {
  it('Should sort by weight descending', () => {
    const prepared = prepareWsRequestArtifacts([
      makeArtifact({ weight: 1 }),
      makeArtifact({ weight: 10 })
    ]);
    expect(prepared.map((a) => a.weight)).toEqual([10, 1]);
  });
});
