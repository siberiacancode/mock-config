import type {
  Entries,
  GraphQLEntitiesByEntityName,
  GraphQLRequestArtifact,
  PlainObject
} from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

interface IsGraphQLRequestMatchedParams {
  cookies: PlainObject;
  headers: PlainObject;
  queries: PlainObject;
  variables?: PlainObject;
}

export const isGraphQLRequestMatched = (
  request: IsGraphQLRequestMatchedParams,
  match: GraphQLRequestArtifact['match']
) => {
  if (!match) return true;

  const entityEntries = Object.entries(match) as Entries<Required<GraphQLEntitiesByEntityName>>;

  return entityEntries.every(([entityName, condition]) => {
    if (isComparator(condition)) {
      return evaluateComparator({ actual: request[entityName], comparator: condition });
    }

    if (entityName === 'variables') {
      return evaluateComparator({
        actual: request.variables,
        comparator: equals(condition)
      });
    }

    const mappedEntityEntries = Object.entries(condition) as Entries<typeof condition>;

    return mappedEntityEntries.every(([key, expected]) => {
      // ✅ important:
      // transform header keys to lower case
      // because browsers send headers in lowercase
      const actualPropertyKey = entityName === 'headers' ? key.toLowerCase() : key;
      const actualPropertyValue = request[entityName][actualPropertyKey];

      const comparator = isComparator(expected) ? expected : equals(expected);

      return evaluateComparator({ actual: actualPropertyValue, comparator });
    });
  });
};
