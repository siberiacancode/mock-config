import type { Broadcast, HttpRequestFields, Interceptor, RequestOptions } from '@/utils/types';

import type { PreparedRestRoute, RestCandidate } from '../createRestRoute/helpers';

import {
  extractPathParams,
  isRestRequestMatched,
  matchRestRequestArtifacts
} from '../createRestRoute/helpers';
import { resolveRouteResponse } from './helpers';

export const createRestHandler = (
  artifacts: PreparedRestRoute[],
  broadcast: Broadcast,
  serverInterceptors: Interceptor[] = []
) => {
  function matchRest(request: Request, path: string) {
    const candidates = matchRestRequestArtifacts({
      artifacts,
      meta: { method: request.method.toLowerCase(), path }
    });

    if (!candidates.length) return;

    return (fields: HttpRequestFields, options?: RequestOptions) =>
      handleRest(request, candidates, fields, options);
  }

  async function handleRest(
    request: Request,
    candidates: RestCandidate[],
    { id, timestamp, cookies, queries, headers, body }: HttpRequestFields,
    options?: RequestOptions
  ) {
    for (const candidate of candidates) {
      const params = extractPathParams(candidate);
      if (!params) return new Response(null, { status: 400 });

      const { artifact } = candidate;
      const values = {
        broadcast,
        cookies,
        params,
        queries,
        ...(request.method !== 'GET' && { body })
      };
      if (!isRestRequestMatched({ ...values, headers }, artifact.match)) continue;

      const meta = { type: 'rest', method: artifact.method, id, timestamp } as const;
      return resolveRouteResponse(request, artifact, values, serverInterceptors, meta, options);
    }

    return new Response(null, { status: 404 });
  }

  return matchRest;
};
