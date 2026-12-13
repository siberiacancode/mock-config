import type { Cookies } from 'cookie';

import type { Query } from './values';

export type ApiType = 'graphql' | 'rest' | 'ws';

export interface HttpRequestFields {
  body: unknown;
  cookies: Cookies;
  headers: Record<string, string>;
  id: number;
  queries: Query;
  timestamp: number;
}
