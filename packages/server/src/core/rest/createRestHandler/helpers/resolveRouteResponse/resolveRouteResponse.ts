import type {
  HttpInterceptorMeta,
  Interceptor,
  RequestOptions,
  RestParams,
  RestRequestArtifact
} from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { sleep } from '@/utils/helpers';

import { isJsonResponse } from '../../../../http/cache';
import { cancelResponseBody, responseHelpers } from '../../../../http/response';

export const resolveRouteResponse = async (
  request: Request,
  { data: respond, match = {}, settings, componentInterceptors = [] }: RestRequestArtifact,
  values: Pick<RestParams, 'broadcast' | 'cookies' | 'params' | 'queries'> & { body?: unknown },
  serverInterceptors: Interceptor[],
  meta: HttpInterceptorMeta,
  options?: RequestOptions
) => {
  const setDelay = (ms: number) => sleep(ms, request.signal);
  const requestParams = { ...values, request, context: {}, setDelay };

  await callHttpRequestInterceptors(meta, requestParams, [
    ...serverInterceptors,
    ...componentInterceptors
  ]);

  const params = { ...requestParams, match, ...responseHelpers };
  let response = await respond(params, options);

  if (request.method === 'GET' && !response.headers.has('Cache-Control')) {
    // ✅ important: Responses returned by fetch have immutable headers.
    response = new Response(response.body, response);
    response.headers.set('Cache-Control', isJsonResponse(response) ? 'no-cache' : 'no-store');
  }

  let result: Response | undefined;
  try {
    if (settings?.delay) await setDelay(settings.delay);

    result = await callHttpResponseInterceptors(meta, params, response, [
      ...componentInterceptors,
      ...serverInterceptors
    ]);
    return result;
  } finally {
    if (response.body !== result?.body) cancelResponseBody(response);
  }
};
