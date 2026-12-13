import type {
  HttpInterceptorMeta,
  Interceptor,
  RestParams,
  RestRequestArtifact
} from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { sleep } from '@/utils/helpers';

import { responseHelpers } from '../responseHelpers/responseHelpers';

const STATUSES_WITHOUT_BODY = new Set([204, 205, 304]);

export const resolveRouteResponse = async (
  request: Request,
  { data, match = {}, settings, componentInterceptors = [] }: RestRequestArtifact,
  values: Pick<RestParams, 'cookies' | 'params' | 'queries'> & { body?: unknown },
  serverInterceptors: Interceptor[],
  meta: HttpInterceptorMeta
) => {
  const setDelay = (ms: number) => sleep(ms, request.signal);
  const requestParams = { ...values, request, context: {}, setDelay };
  await callHttpRequestInterceptors(meta, requestParams, [
    ...serverInterceptors,
    ...componentInterceptors
  ]);

  const params = { ...requestParams, match, ...responseHelpers };
  const status = settings?.status ?? 200;
  let response: Response;

  if (typeof data === 'function') {
    response = await data(params);

    if (!(response instanceof Response)) {
      throw new TypeError('REST handler must return a Response');
    }
  } else if (data === undefined || STATUSES_WITHOUT_BODY.has(status)) {
    response = new Response(null, { status });
  } else {
    response = Response.json(data, { status });
  }

  if (request.method === 'GET' && !response.headers.has('Cache-Control')) {
    // ✅ important: Responses returned by fetch have immutable headers.
    response = new Response(response.body, response);
    response.headers.set('Cache-Control', 'no-store');
  }

  if (settings?.delay) await setDelay(settings.delay);

  return callHttpResponseInterceptors(meta, params, response, [
    ...componentInterceptors,
    ...serverInterceptors
  ]);
};
