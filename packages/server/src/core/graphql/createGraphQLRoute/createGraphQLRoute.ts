import type { Express } from 'express';

import type {
  GraphQLOperationType,
  GraphQLParams,
  GraphQLRequestArtifact,
  Interceptor
} from '@/utils/types';

import {
  asyncHandler,
  getGraphQLInput,
  parseGraphQLQuery,
  sleep,
  trimTrailingSlashes
} from '@/utils/helpers';

import { interceptExpressRequest } from '../../../server/startMockServer/interceptExpressRequest';
import { isGraphQLRequestMatched, matchGraphQLRequestArtifacts } from './helpers';

interface CreateGraphQLRouteParams {
  graphQLRequestArtifacts: GraphQLRequestArtifact[];
  server: Express;
  serverInterceptors?: Interceptor[];
}

export const createGraphQLRoute = ({
  server,
  graphQLRequestArtifacts,
  serverInterceptors = []
}: CreateGraphQLRouteParams) =>
  server.use(
    asyncHandler(async (request, response, next) => {
      if (request.method !== 'GET' && request.method !== 'POST') return next();

      const graphQLInput = getGraphQLInput(request);
      if (!graphQLInput.query) return next();

      const query = parseGraphQLQuery(graphQLInput.query);
      if (!query) return next();

      const matchedRequestArtifacts = matchGraphQLRequestArtifacts({
        artifacts: graphQLRequestArtifacts,
        meta: {
          path: trimTrailingSlashes(request.path),
          query: graphQLInput.query,
          eventName: query.eventName,
          operationType: query.operationType,
          operationName: query.operationName
        }
      });

      if (!matchedRequestArtifacts.length) return next();

      const matchedRouteConfig = matchedRequestArtifacts.find(({ config }) =>
        isGraphQLRequestMatched({ request, variables: graphQLInput.variables }, config.entities)
      );

      if (!matchedRouteConfig) return next();

      const sendInterceptedResponse = await interceptExpressRequest(
        request,
        {
          type: 'graphql',
          operationType: query.operationType as GraphQLOperationType,
          query: graphQLInput.query,
          operationName: query.operationName,
          variables: graphQLInput.variables
        },
        serverInterceptors,
        matchedRouteConfig.componentInterceptors,
        matchedRouteConfig.config.entities
      );

      const params: GraphQLParams = {
        request,
        response,
        next,
        entities: matchedRouteConfig.config.entities ?? {},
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

      const resolvedData =
        typeof matchedRouteConfig.config.data === 'function'
          ? await matchedRouteConfig.config.data(params)
          : matchedRouteConfig.config.data;

      if (response.headersSent) {
        return;
      }

      if (matchedRouteConfig.config.settings?.status) {
        response.statusCode = matchedRouteConfig.config.settings.status;
      }

      if (matchedRouteConfig.operationType === 'query') {
        response.set('Cache-control', 'no-cache');
      }

      if (matchedRouteConfig.config.settings?.delay) {
        await sleep(matchedRouteConfig.config.settings.delay);
      }

      if (response.headersSent) {
        return;
      }

      if (sendInterceptedResponse) return sendInterceptedResponse(response, resolvedData);

      return response.json(resolvedData);
    })
  );
