import type { RestParams, RestRequestArtifact } from '@/utils/types';

import { sleep } from '@/utils/helpers';

import { responseHelpers } from '../responseHelpers/responseHelpers';

const STATUSES_WITHOUT_BODY = new Set([204, 205, 304]);

export const resolveRouteResponse = async (
  request: Request,
  { data, match = {}, settings }: RestRequestArtifact,
  values: Pick<RestParams, 'cookies' | 'params' | 'queries'> & { body?: unknown }
) => {
  const setDelay = (ms: number) => sleep(ms, request.signal);
  const status = settings?.status ?? 200;
  let response: Response;

  if (typeof data === 'function') {
    response = await data({
      ...values,
      request,
      context: {},
      match,
      setDelay,
      ...responseHelpers
    });

    if (!(response instanceof Response)) {
      throw new TypeError('REST handler must return a Response');
    }
  } else if (data === undefined || STATUSES_WITHOUT_BODY.has(status)) {
    response = new Response(null, { status });
  } else {
    response = Response.json(data, { status });
  }

  if (settings?.delay) await setDelay(settings.delay);

  if (request.method === 'GET' && !response.headers.has('Cache-Control')) {
    // Responses returned by fetch have immutable headers.
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');

    response = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  return response;
};
