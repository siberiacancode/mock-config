import type { Request } from 'express';

import type {
  Entries,
  GraphQLEntitiesByEntityName,
  GraphQLRequestArtifact,
  PlainObject
} from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../entities';

interface IsGraphQLRequestMatchedParams {
  request: Request;
  variables?: PlainObject;
}

export const isGraphQLRequestMatched = (
  { request, variables }: IsGraphQLRequestMatchedParams,
  entities: GraphQLRequestArtifact['config']['entities']
) => {
  if (!entities) return true;

  const entityEntries = Object.entries(entities) as Entries<Required<GraphQLEntitiesByEntityName>>;

  return entityEntries.every(([entityName, valueOrComparator]) => {
    const actualEntity = entityName === 'variables' ? variables : request[entityName];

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
