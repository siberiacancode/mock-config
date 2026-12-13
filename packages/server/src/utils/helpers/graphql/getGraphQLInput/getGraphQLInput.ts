import type { Query } from '@/utils/types';

import { isPlainObject } from '../../is';

interface GetGraphQLInputParams {
  body?: unknown;
  method: string;
  queries?: Query;
}

export const getGraphQLInput = ({ method, queries, body }: GetGraphQLInputParams) => {
  const isGet = method === 'GET';
  const input = isGet ? queries : body;

  if (!isPlainObject(input) || typeof input.query !== 'string') return null;

  const { query, operationName } = input;
  if (operationName != null && typeof operationName !== 'string') return null;

  let variables = input.variables;
  if (isGet && typeof variables === 'string') {
    try {
      variables = variables ? JSON.parse(variables) : undefined;
    } catch {
      return null;
    }
  }

  if (variables != null && !isPlainObject(variables)) return null;

  return {
    query,
    body: isGet ? undefined : input,
    operationName: isGet && operationName === '' ? undefined : operationName,
    variables: variables ?? undefined
  };
};
