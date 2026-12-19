import type {
  HttpInterceptorMeta,
  Interceptor,
  RequestOptions,
  RestParams,
  RestRequestArtifact
} from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { sleep } from '@/utils/helpers';

import { resolveRestData } from '../createRestData/createRestData';
import { responseHelpers } from '../responseHelpers/responseHelpers';

export const resolveRouteResponse = async (
  request: Request,
  { data, match = {}, settings, componentInterceptors = [] }: RestRequestArtifact,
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
  let response = await resolveRestData(data, params, settings?.status ?? 200, options);

  if (request.method === 'GET' && !response.headers.has('Cache-Control')) {
    // ✅ important: Responses returned by fetch have immutable headers.
    response = new Response(response.body, response);
    response.headers.set('Cache-Control', 'no-store');
  }

  if (settings?.delay) {
    await setDelay(settings.delay);
  }

  return callHttpResponseInterceptors(meta, params, response, [
    ...componentInterceptors,
    ...serverInterceptors
  ]);
};
