import type { Cookies, SerializeOptions } from 'cookie';

import type { Query } from './values';
import type { Broadcast } from './ws';

export type ApiType = 'graphql' | 'rest' | 'ws';

export interface HttpParams<Queries = Query> {
  broadcast: Broadcast;
  context: Record<string, unknown>;
  cookies: Cookies;
  queries: Queries;
  request: Request;
  clearCookie: (response: Response, name: string, options?: SerializeOptions) => void;
  setCookie: (response: Response, name: string, value: string, options?: SerializeOptions) => void;
  setDelay: (delay: number) => Promise<void>;
}

export interface HttpRequestFields {
  body: unknown;
  cookies: Cookies;
  headers: Record<string, string>;
  id: number;
  queries: Query;
  timestamp: number;
}
