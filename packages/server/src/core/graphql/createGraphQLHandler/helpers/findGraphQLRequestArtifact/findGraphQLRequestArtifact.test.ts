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

      const rejectedByMatch = { ...artifact, weight: 1 };
      const otherPath = { ...artifact, baseUrl: '/other' };
      const otherName = { ...artifact, identifier: 'Other' };

      for (const identifier of [
        `${operationType}  Users { users {id} }`,
        /^(query|subscription) Users\{users\{id\}\}$/,
        'Users',
        /^Users$/g,
        'users',
        /^users$/
      ]) {
        const [expected] = prepareGraphQLRequestArtifacts([{ ...artifact, identifier }]);

        const found = findGraphQLRequestArtifact({
          artifacts: [rejectedByMatch, otherPath, otherName, expected, artifact],
          path: '/api',
          operation,
          matches: (candidate) => candidate !== rejectedByMatch
        });

        expect(found).toBe(expected);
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
