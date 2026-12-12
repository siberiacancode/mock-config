import { parseCookie } from 'cookie';

import type { MockServerEngine, RestRequestArtifact } from '@/utils/types';

import { collectFields, normalizeUrl, parseRequestBody } from '@/utils/helpers';

import {
  extractPathParams,
  isRestRequestMatchedByEntities,
  matchRestRequestArtifacts
} from '../createRestRoute/helpers';
import { resolveRouteResponse } from './helpers';

export const createRestHandler =
  (artifacts: RestRequestArtifact[]): MockServerEngine['handleRequest'] =>
  async (request) => {
    const url = new URL(request.url);
    const requestPath = normalizeUrl(url.pathname);
    const matchedArtifacts = matchRestRequestArtifacts({
      artifacts,
      meta: {
        method: request.method.toLowerCase(),
        path: requestPath
      }
    });

    if (!matchedArtifacts.length) return new Response(null, { status: 404 });

    const cookies = parseCookie(request.headers.get('cookie') ?? '');
    const queries = collectFields(url.searchParams);
    const headers = Object.fromEntries(request.headers);

    const isGet = request.method === 'GET';
    let body;

    try {
      if (!isGet) body = await parseRequestBody(request);
    } catch (error) {
      // Fetch formData() throws TypeError for malformed multipart or URL-encoded bodies.
      if (error instanceof SyntaxError || error instanceof TypeError) {
        return new Response(null, { status: 400 });
      }

      throw error;
    }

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

      const values = { cookies, params, queries, ...(!isGet && { body }) };
      if (!isRestRequestMatchedByEntities({ ...values, headers }, artifact.match)) continue;

      return resolveRouteResponse(request, artifact, values);
    }

    return new Response(null, { status: 404 });
  };
