import type { DocumentNode } from 'graphql';

import { getOperationAST, parse, print, stripIgnoredCharacters } from 'graphql';

import type { GraphQLIdentifier } from '@/utils/types';

const normalizeDocument = (document: DocumentNode) => stripIgnoredCharacters(print(document));

export const prepareGraphQLIdentifier = (identifier: GraphQLIdentifier) =>
  typeof identifier === 'string' && identifier.includes('{')
    ? normalizeDocument(parse(identifier))
    : identifier;

export const parseGraphQLQuery = (query: string, operationName?: string | null) => {
  let document;
  try {
    document = parse(query);
  } catch {
    return null;
  }

  const operation = getOperationAST(document, operationName);
  if (!operation) return null;

  return {
    document: normalizeDocument(document),
    operationType: operation.operation,
    operationName: operation.name?.value,
    eventName: operation.selectionSet.selections.find((selection) => selection.kind === 'Field')
      ?.name.value
  };
};
