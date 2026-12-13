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
  variables: PlainObject;
}

export const isGraphQLRequestMatched = (
  request: IsGraphQLRequestMatchedParams,
  match: GraphQLRequestArtifact['match']
) => {
  if (!match) return true;

  const entityEntries = Object.entries(match) as Entries<Required<GraphQLEntitiesByEntityName>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = request[entityName];

    if (isComparator(valueOrComparator)) {
      return evaluateComparator({ actual: actualEntity, comparator: valueOrComparator });
    }

    if (entityName === 'variables') {
      return evaluateComparator({ actual: actualEntity, comparator: equals(valueOrComparator) });
    }

    const mappedEntityEntries = Object.entries(valueOrComparator) as Entries<
      typeof valueOrComparator
    >;

    return mappedEntityEntries.every(([entityPropertyKey, valueOrComparator]) => {
      // ✅ important:
      // transform header keys to lower case
      // because browsers send headers in lowercase
      const actualPropertyKey =
        entityName === 'headers' ? entityPropertyKey.toLowerCase() : entityPropertyKey;
      const actualPropertyValue = actualEntity[actualPropertyKey];

      const comparator = isComparator(valueOrComparator)
        ? valueOrComparator
        : equals(valueOrComparator);

      return evaluateComparator({ actual: actualPropertyValue, comparator });
    });
  });
};
