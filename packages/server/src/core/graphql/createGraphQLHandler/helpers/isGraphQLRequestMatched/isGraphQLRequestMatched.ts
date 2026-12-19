import type { Entries, GraphQLMatch, GraphQLRequestArtifact, PlainObject } from '@/utils/types';

import { evaluateComparator, isComparator } from '@/utils/helpers';

import { equals } from '../../../../comparators';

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

  const matchEntries = Object.entries(match) as Entries<Required<GraphQLMatch>>;

  return matchEntries.every(([field, condition]) => {
    if (isComparator(condition)) {
      return evaluateComparator({ actual: request[field], comparator: condition });
    }

    if (field === 'variables') {
      return evaluateComparator({
        actual: request.variables,
        comparator: equals(condition)
      });
    }

    const propertyEntries = Object.entries(condition) as Entries<typeof condition>;

    return propertyEntries.every(([key, expected]) => {
      // ✅ important:
      // transform header keys to lower case
      // because browsers send headers in lowercase
      const actualKey = field === 'headers' ? key.toLowerCase() : key;
      const actualValue = request[field][actualKey];

      const comparator = isComparator(expected) ? expected : equals(expected);

      return evaluateComparator({ actual: actualValue, comparator });
    });
  });
};
