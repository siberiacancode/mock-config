import { describe, expect, it } from 'vitest';

import type { GraphQLRequestArtifact, GraphqlTransportWsRequestArtifact } from '@/utils/types';

import { parseGraphQLQuery } from '@/utils/helpers';

import { prepareGraphQLRequestArtifacts } from '../prepareGraphQLRequestArtifacts/prepareGraphQLRequestArtifacts';
import { findGraphQLRequestArtifact } from './findGraphQLRequestArtifact';

describe('findGraphQLRequestArtifact', () => {
  it.each(['query', 'subscription'] as const)(
    'Should match the first eligible %s by document, operation or field',
    (operationType) => {
      const operation = parseGraphQLQuery(`${operationType} Users { users { id } }`)!;
      const base = { baseUrl: '/api', weight: 0, identifier: 'Users' };
      const artifact: GraphQLRequestArtifact | GraphqlTransportWsRequestArtifact =
        operationType === 'query'
          ? { ...base, operationType, kind: 'graphql', data: {} }
          : { ...base, operationType, type: 'graphql-ws', config: { data: {} } };

      for (const identifier of [
        `${operationType}  Users { users {id} }`,
        /^(query|subscription) Users\{users\{id\}\}$/,
        'Users',
        /^Users$/g,
        'users',
        /^users$/
      ]) {
        const artifacts = prepareGraphQLRequestArtifacts([
          { ...artifact, baseUrl: '/other' },
          { ...artifact, identifier: 'Other' },
          { ...artifact, weight: 1 },
          { ...artifact, identifier },
          artifact
        ]);
        const found = findGraphQLRequestArtifact({
          artifacts,
          path: '/api',
          operation,
          matches: (candidate) => candidate.weight === 0
        });
        expect(found).toBe(artifacts[3]);
      }
      expect(
        findGraphQLRequestArtifact({
          artifacts: [artifact],
          path: '/api',
          operation: parseGraphQLQuery('mutation Users { users }')!,
          matches: () => true
        })
      ).toBeUndefined();
    }
  );
});
