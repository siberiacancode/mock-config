import { describe, expect, it } from 'vitest';

import { getGraphQLInput } from './getGraphQLInput';

describe('getGraphQLInput', () => {
  const query = 'query GetCharacters { characters { name } }';
  const operationName = 'GetCharacters';

  it('Should decode GET variables and read the selected operation', () => {
    expect(
      getGraphQLInput({ query, operationName, variables: '{"limit":10}' }, true)
    ).toStrictEqual({ body: undefined, query, operationName, variables: { limit: 10 } });
  });

  it('Should use POST variables and operationName from the body', () => {
    const input = { query, operationName, variables: { limit: 10 } };
    expect(getGraphQLInput(input, false)).toStrictEqual({ ...input, body: input });
  });

  it.each([true, false])('Should preserve omitted variables for matching (isGet=%s)', (isGet) => {
    expect(getGraphQLInput({ query }, isGet)).toStrictEqual({
      query,
      body: isGet ? undefined : { query },
      operationName: undefined,
      variables: undefined
    });
    expect(getGraphQLInput({}, isGet)).toBeNull();
  });

  it('Should reject malformed variables and invalid parameter types', () => {
    expect(getGraphQLInput({ query, variables: '{' }, true)).toBeNull();
    expect(getGraphQLInput({ query, variables: '[]' }, true)).toBeNull();
    expect(getGraphQLInput({ query, variables: '1' }, false)).toBeNull();
    expect(getGraphQLInput({ query, operationName: 1 }, false)).toBeNull();
  });
});
