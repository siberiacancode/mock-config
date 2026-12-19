import { describe, expect, it } from 'vitest';

import { getGraphQLInput } from './getGraphQLInput';

describe('getGraphQLInput', () => {
  const query = 'query GetCharacters { characters { name } }';
  const operationName = 'GetCharacters';

  it('Should decode GET variables and read the selected operation', () => {
    const queries = { query, operationName, variables: '{"limit":10}' };

    expect(getGraphQLInput({ method: 'GET', queries })).toStrictEqual({
      body: undefined,
      query,
      operationName,
      variables: { limit: 10 }
    });
  });

  it('Should use POST variables and operationName from the body', () => {
    const body = { query, operationName, variables: { limit: 10 } };

    expect(getGraphQLInput({ method: 'POST', body })).toStrictEqual({ ...body, body });
  });

  it.each(['GET', 'POST'])(
    'Should preserve omitted variables for matching %s requests',
    (method) => {
      const input = method === 'GET' ? { queries: { query } } : { body: { query } };

      expect(getGraphQLInput({ method, ...input })).toStrictEqual({
        query,
        body: method === 'GET' ? undefined : { query },
        operationName: undefined,
        variables: undefined
      });
      expect(getGraphQLInput({ method, queries: {}, body: {} })).toBeNull();
    }
  );

  it('Should reject malformed variables and invalid parameter types', () => {
    expect(getGraphQLInput({ method: 'GET', queries: { query, variables: '{' } })).toBeNull();
    expect(getGraphQLInput({ method: 'GET', queries: { query, variables: '[]' } })).toBeNull();
    expect(getGraphQLInput({ method: 'POST', body: { query, variables: '1' } })).toBeNull();
    expect(getGraphQLInput({ method: 'POST', body: { query, operationName: 1 } })).toBeNull();
  });
});
