import type {
  Broadcast,
  HttpRequestFields,
  Interceptor,
  RequestOptions,
  RestRequestArtifact
} from '@/utils/types';

import {
  extractPathParams,
  isRestRequestMatched,
  matchRestRequestArtifacts
} from '../createRestRoute/helpers';
import { resolveRouteResponse } from './helpers';

export const createRestHandler =
  (
    artifacts: RestRequestArtifact[],
    broadcast: Broadcast,
    serverInterceptors: Interceptor[] = []
  ) =>
  (request: Request, requestPath: string) => {
    const matchedArtifacts = matchRestRequestArtifacts({
      artifacts,
      meta: {
        method: request.method.toLowerCase(),
        path: requestPath
      }
    });

    if (!matchedArtifacts.length) return;

    return async (
      { id, timestamp, cookies, queries, headers, body }: HttpRequestFields,
      options?: RequestOptions
    ) => {
      for (const artifact of matchedArtifacts) {
        let params;

        try {
          params = extractPathParams(artifact, requestPath);
        } catch (error) {
          if (error instanceof URIError) {
            return new Response(null, { status: 400 });
          }

          throw error;
        }

        const values = {
          broadcast,
          cookies,
          params,
          queries,
          ...(request.method !== 'GET' && { body })
        };
        if (!isRestRequestMatched({ ...values, headers }, artifact.match)) continue;

        return resolveRouteResponse(
          request,
          artifact,
          values,
          serverInterceptors,
          {
            type: 'rest',
            method: artifact.method,
            id,
            timestamp
          },
          options
        );
      }

      return new Response(null, { status: 404 });
    };
  };
