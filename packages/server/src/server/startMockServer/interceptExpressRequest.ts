import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

import type { ApiContext, Interceptor, RestEntitiesByEntityName } from '@/utils/types';

import { callHttpRequestInterceptors, callHttpResponseInterceptors } from '@/core/interceptors';
import { sleep } from '@/utils/helpers';

import { responseHelpers } from '../../core/rest/createRestHandler/helpers/responseHelpers/responseHelpers';
import { toFetchHeaders, writeNodeResponse } from '../nodeAdapter/helpers';

export const interceptExpressRequest = async (
  request: ExpressRequest,
  api: ApiContext,
  serverInterceptors: Interceptor[],
  componentInterceptors: Interceptor[] = [],
  match: RestEntitiesByEntityName = {}
) => {
  if (!serverInterceptors.length && !componentInterceptors.length) return;

  const meta = { ...api, id: request.id, timestamp: request.timestamp };
  const body = typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
  const params = {
    request: new Request(`${request.protocol}://${request.get('host')}${request.originalUrl}`, {
      method: request.method,
      headers: toFetchHeaders(request.headers),
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : body
    }),
    context: request.context,
    broadcast: request.context.broadcast,
    cookies: request.cookies,
    params: request.params,
    queries: request.queries,
    body: request.body,
    setDelay: sleep
  };

  await callHttpRequestInterceptors(meta, params, [
    ...serverInterceptors,
    ...componentInterceptors
  ]);

  return async (response: ExpressResponse, data: unknown) => {
    const headers = toFetchHeaders(response.getHeaders());
    const init = { headers, status: response.statusCode };
    let result: Response;
    if (data instanceof Response) {
      result = data;
    } else if (data === undefined || [204, 205, 304].includes(init.status)) {
      result = new Response(null, init);
    } else if (data instanceof Uint8Array) {
      result = new Response(new Uint8Array(data), init);
    } else if (headers.has('content-type') && typeof data === 'string') {
      result = new Response(data, init);
    } else {
      result = Response.json(data, init);
    }

    const intercepted = await callHttpResponseInterceptors(
      meta,
      { ...params, match, ...responseHelpers },
      result,
      [...componentInterceptors, ...serverInterceptors]
    );

    for (const name of response.getHeaderNames()) {
      if (!name.startsWith('access-control-')) response.removeHeader(name);
    }
    await writeNodeResponse(intercepted, response);
  };
};
