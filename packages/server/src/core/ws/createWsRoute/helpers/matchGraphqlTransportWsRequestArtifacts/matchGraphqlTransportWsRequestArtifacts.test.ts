import { describe, expect, it, vi } from 'vitest';

import type { GraphqlTransportWsRequestArtifact } from '@/utils/types';

import { matchGraphQLRequestArtifacts } from '@/core/graphql';
import { parseGraphQLQuery, prepareGraphQLIdentifier } from '@/utils/helpers';

const makeArtifact = (overrides: Partial<GraphqlTransportWsRequestArtifact>) =>
  ({
    type: 'graphql-ws',
    baseUrl: '',
    operationType: 'subscription',
    identifier: 'Users',
    config: { data: { ok: true } },
    weight: 0,
    ...overrides
  }) as GraphqlTransportWsRequestArtifact;

describe('matchGraphQLRequestArtifacts', () => {
  it('Should not match when path differs from baseUrl', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ baseUrl: '/sub' })],
      meta: {
        path: '/other',
        operationType: 'subscription',
        operationName: 'Users'
      }
    });
    expect(matched).toHaveLength(0);
  });

  it('Should return empty when operationType is not subscription', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: 'Users' })],
      meta: {
        path: '',
        operationType: 'query',
        operationName: 'Users'
      }
    });
    expect(matched).toHaveLength(0);
  });

  it('Should match equivalent queries with different insignificant whitespace', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [
        makeArtifact({ identifier: prepareGraphQLIdentifier('subscription Users { id }') })
      ],
      meta: {
        path: '',
        operationType: 'subscription',
        document: parseGraphQLQuery('subscription  Users  {  id  }')!.document
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match query by regexp identifier', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: /^subscription.*Users\{id\}$/ })],
      meta: {
        path: '',
        operationType: 'subscription',
        document: parseGraphQLQuery('subscription  Users  {  id  }')!.document
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match operation name string', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: 'Users' })],
      meta: {
        path: '',
        operationType: 'subscription',
        operationName: 'Users'
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match operation name string when query exists', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: 'Users' })],
      meta: {
        path: '',
        operationType: 'subscription',
        document: parseGraphQLQuery('subscription Users { id }')!.document,
        operationName: 'Users'
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match operation name regexp', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: /^users$/g })],
      meta: {
        path: '',
        operationType: 'subscription',
        operationName: 'users'
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match event name', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: 'users:created' })],
      meta: {
        path: '',
        operationType: 'subscription',
        eventName: 'users:created'
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should match event name string when query exists', () => {
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [makeArtifact({ identifier: 'users' })],
      meta: {
        path: '',
        operationType: 'subscription',
        document: parseGraphQLQuery('subscription UsersSub { users { id } }')!.document,
        eventName: 'users'
      }
    });
    expect(matched).toHaveLength(1);
  });

  it('Should return empty and warn when no match found', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const artifact = makeArtifact({ identifier: 'Users' });
    const matched = matchGraphQLRequestArtifacts({
      artifacts: [artifact],
      meta: {
        path: '',
        operationType: 'subscription',
        operationName: 'Other',
        eventName: 'users:created'
      }
    });
    expect(matched).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      `[mock-config] GraphQL artifact was skipped: ${JSON.stringify(artifact)}`
    );
    warnSpy.mockRestore();
  });
});
