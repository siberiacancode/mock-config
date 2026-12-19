import type { Cors } from '@/utils/types';

import { DEFAULT } from '@/utils/constants';

import { getAllowedOrigins } from './helpers';

export const resolveCors = async (request: Request, cors?: Cors) => {
  const origin = request.headers.get('origin');
  const headers = new Headers();

  if (cors) {
    if (!origin) return;

    const origins =
      typeof cors.origin === 'function' ? await cors.origin(request.clone()) : cors.origin;
    // ✅ important: A fresh RegExp resets lastIndex for global and sticky patterns on each request.
    const allowed = getAllowedOrigins(origins).some((value) =>
      value instanceof RegExp ? new RegExp(value).test(origin) : value === origin
    );
    if (!allowed) return;

    headers.set('Access-Control-Allow-Origin', origin);
  } else {
    headers.set('Access-Control-Allow-Origin', DEFAULT.CORS.ORIGIN);
  }

  headers.set(
    'Access-Control-Allow-Credentials',
    String(cors?.credentials ?? DEFAULT.CORS.CREDENTIALS)
  );
  headers.set(
    'Access-Control-Expose-Headers',
    cors?.exposedHeaders?.join(', ') ?? DEFAULT.CORS.EXPOSED_HEADERS
  );

  const preflight =
    request.method === 'OPTIONS' &&
    Boolean(origin && request.headers.get('access-control-request-method'));

  if (preflight) {
    headers.set('Access-Control-Allow-Methods', cors?.methods?.join(', ') ?? DEFAULT.CORS.METHODS);
    headers.set(
      'Access-Control-Allow-Headers',
      cors?.allowedHeaders?.join(', ') ?? DEFAULT.CORS.ALLOWED_HEADERS
    );
    headers.set('Access-Control-Max-Age', String(cors?.maxAge ?? DEFAULT.CORS.MAX_AGE));
  }

  return { headers, preflight };
};
