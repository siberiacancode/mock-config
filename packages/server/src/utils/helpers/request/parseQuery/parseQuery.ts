import { collectFields } from '../collectFields/collectFields';

export const parseQuery = (requestUrl: string) => {
  // Relative request URLs need a base, but only the query is used.
  const url = new URL(requestUrl, 'http://localhost');
  return collectFields(url.searchParams);
};
