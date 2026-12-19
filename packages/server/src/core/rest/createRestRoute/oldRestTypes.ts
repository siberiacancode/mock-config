import type {
  CookieOptions,
  Request as ExpressRequest,
  Response as ExpressResponse
} from 'express';

import type { Data, MaybePromise, RestEntitiesByEntityName } from '@/utils/types';

type RestCookieValue = string | undefined;
type RestHeaderValue = number | string | string[] | undefined;

export interface OldRestParams {
  entities: RestEntitiesByEntityName;
  request: ExpressRequest;
  response: ExpressResponse;
  appendHeader: (field: string, value?: string | string[]) => void;
  attachment: (filename: string) => void;
  broadcast: <Response>(response: Response) => void;
  clearCookie: (name: string, options?: CookieOptions) => void;
  getCookie: (name: string) => RestCookieValue;
  getRequestHeader: (field: string) => RestHeaderValue;
  getRequestHeaders: () => Record<string, RestHeaderValue>;
  getResponseHeader: (field: string) => RestHeaderValue;
  getResponseHeaders: () => Record<string, RestHeaderValue>;
  next: () => void;
  setCookie: (name: string, value: string, options?: CookieOptions) => void;
  setDelay: (delay: number) => Promise<void>;
  setHeader: (field: string, value?: string | string[]) => void;
  setStatusCode: (statusCode: number) => void;
}

export type OldRestDataResponseFunction = (params: OldRestParams) => MaybePromise<Data>;
