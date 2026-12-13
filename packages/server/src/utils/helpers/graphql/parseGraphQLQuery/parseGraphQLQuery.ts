import type { DocumentNode } from 'graphql';

import { parse, print, stripIgnoredCharacters } from 'graphql';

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

  const operations = document.definitions.filter(
    (definition) => definition.kind === 'OperationDefinition'
  );
  // ✅ important: A single subscription is selected by its document even if the client sends another name.
  const singleSubscription = operations.length === 1 && operations[0].operation === 'subscription';
  const candidates =
    operationName == null || singleSubscription
      ? operations
      : operations.filter((operation) => operation.name?.value === operationName);

  const normalized = normalizeDocument(document);
  if (candidates.length !== 1) return { document: normalized };

  const [operation] = candidates;
  return {
    document: normalized,
    operationType: operation.operation,
    operationName: operation.name?.value,
    eventName: operation.selectionSet.selections.find((selection) => selection.kind === 'Field')
      ?.name.value
  };
};
