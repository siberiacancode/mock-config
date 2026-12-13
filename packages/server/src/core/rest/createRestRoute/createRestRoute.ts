import type { Express } from 'express';

import type { Data, Interceptor, RestMethod, RestRequestArtifact } from '@/utils/types';

import { asyncHandler, normalizeUrl, sleep } from '@/utils/helpers';

import type { OldRestDataResponseFunction, OldRestParams } from './oldRestTypes';

import { interceptExpressRequest } from '../../../server/startMockServer/interceptExpressRequest';
import { extractPathParams, isRestRequestMatched, matchRestRequestArtifacts } from './helpers';

interface CreateRestRoutesParams {
  restRequestArtifacts: RestRequestArtifact[];
  server: Express;
  serverInterceptors?: Interceptor[];
}

export const createRestRoute = ({
  server,
  restRequestArtifacts,
  serverInterceptors = []
}: CreateRestRoutesParams) =>
  server.use(
    asyncHandler(async (request, response, next) => {
      const requestMethod = request.method.toLowerCase() as RestMethod;
      const previousParams = { ...request.params };

      const requestPath = normalizeUrl(request.path);
      const matchedRequestArtifacts = matchRestRequestArtifacts({
        artifacts: restRequestArtifacts,
        meta: {
          method: requestMethod,
          path: requestPath
        }
      });

      if (!matchedRequestArtifacts.length) return next();

      const matchedRouteConfig = matchedRequestArtifacts.find((artifact) => {
        request.params = extractPathParams(artifact, requestPath);
        return isRestRequestMatched(request, artifact.match);
      });

      if (!matchedRouteConfig) {
        request.params = previousParams;
        return next();
      }

      const sendInterceptedResponse = await interceptExpressRequest(
        request,
        { type: 'rest', method: requestMethod },
        serverInterceptors,
        matchedRouteConfig.componentInterceptors,
        matchedRouteConfig.match
      );

      if (matchedRouteConfig.settings?.status) {
        response.statusCode = matchedRouteConfig.settings.status;
      }

      // ✅ important:
      // set 'Cache-Control' header for explicit browsers response revalidate: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control
      // this code should place before response interceptors for giving opportunity to rewrite 'Cache-Control' header
      if (request.method === 'GET') response.set('Cache-control', 'no-store');

      const params: OldRestParams = {
        request,
        response,
        next,
        entities: matchedRouteConfig.match ?? {},
        broadcast: (payload) => {
          request.context.broadcast(payload);
        },
        appendHeader: (field, value) => {
          response.append(field, value);
        },
        attachment: (filename) => {
          response.attachment(filename);
        },
        clearCookie: (name, options) => {
          response.clearCookie(name, options);
        },
        getCookie: (name) => request.cookies[name],
        getRequestHeader: (field) => request.headers[field],
        getRequestHeaders: () => request.headers,
        getResponseHeader: (field) => response.getHeader(field),
        getResponseHeaders: () => response.getHeaders(),
        setCookie: (name, value, options) => {
          if (options) {
            response.cookie(name, value, options);
            return;
          }
          response.cookie(name, value);
        },
        setDelay: async (delay) => {
          await sleep(delay);
        },
        setHeader: (field, value) => {
          response.set(field, value);
        },
        setStatusCode: (statusCode) => {
          response.statusCode = statusCode;
        }
      };

      const routeData: Data | OldRestDataResponseFunction = matchedRouteConfig.data;
      const resolvedData = typeof routeData === 'function' ? await routeData(params) : routeData;

      if (response.headersSent) {
        return;
      }

      if (matchedRouteConfig.settings?.delay) {
        await sleep(matchedRouteConfig.settings.delay);
      }

      if (response.headersSent) {
        return;
      }

      if (sendInterceptedResponse) return sendInterceptedResponse(response, resolvedData);

      if (response.getHeader('content-type')) {
        return response.send(resolvedData);
      }

      return response.json(resolvedData);
    })
  );
