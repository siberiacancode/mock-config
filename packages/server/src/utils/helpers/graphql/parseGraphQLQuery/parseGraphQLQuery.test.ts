import { describe, expect, it } from 'vitest';

import { parseGraphQLQuery } from './parseGraphQLQuery';

describe('parseGraphQLQuery', () => {
  it('Should parse graphQL query', () => {
    const parsedQuery = parseGraphQLQuery('query GetCharacters { characters { name } }');

    expect(parsedQuery).toStrictEqual({
      document: 'query GetCharacters{characters{name}}',
      eventName: 'characters',
      operationType: 'query',
      operationName: 'GetCharacters'
    });
  });

  it('Should parse graphQL mutation', () => {
    const parsedQuery = parseGraphQLQuery(
      'mutation CreateCharacters($name: String!) { createCharacters(name: $name) { name } }'
    );

    expect(parsedQuery).toStrictEqual({
      document: 'mutation CreateCharacters($name:String!){createCharacters(name:$name){name}}',
      eventName: 'createCharacters',
      operationType: 'mutation',
      operationName: 'CreateCharacters'
    });
  });

  it('Should select a named mutation in a document with multiple operations', () => {
    const query = 'query GetUsers { users } mutation UpdateUser { updateUser }';

    expect(parseGraphQLQuery(query, 'UpdateUser')).toMatchObject({
      eventName: 'updateUser',
      operationType: 'mutation',
      operationName: 'UpdateUser'
    });
  });

  it('Should parse graphQL query with empty operationName', () => {
    const parsedQuery = parseGraphQLQuery('query { users { name } }');

    expect(parsedQuery).toStrictEqual({
      document: '{users{name}}',
      eventName: 'users',
      operationType: 'query',
      operationName: undefined
    });
  });
});
