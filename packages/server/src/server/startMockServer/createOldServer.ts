import type { Express } from 'express';

import bodyParser from 'body-parser';
import express from 'express';
import { WebSocketServer } from 'ws';

import type {
  GraphQLRequestArtifact,
  MockServerConfig,
  RestRequestArtifact,
  WsRequestArtifact
} from '@/utils/types';

import { createGraphQLRoute, prepareGraphQLRequestArtifacts } from '@/core/graphql';
import {
  contextMiddleware,
  cookieParseMiddleware,
  corsMiddleware,
  errorMiddleware,
  noCorsMiddleware,
  staticMiddleware
} from '@/core/middlewares';
import { createRestRoute, prepareRestRequestArtifacts } from '@/core/rest';
import {
  calculateGraphqlTransportWsRouteConfigWeight,
  createWsRoute,
  prepareWsRequestArtifacts
} from '@/core/ws';
import {
  asyncHandler,
  calculateMatchWeight,
  getBaseUrl,
  isPathWithinBaseUrl,
  parseRequestBody
} from '@/utils/helpers';
import { validateMockServerConfig } from '@/utils/validate';

import { toFetchRequest } from '../nodeAdapter/helpers';

export const createOldServer = (
  mockServerConfig: MockServerConfig,
  server: Express = express()
) => {
  validateMockServerConfig(mockServerConfig);

  const ws = new WebSocketServer({
    noServer: true
  });

  const { settings, components } = mockServerConfig;
  const { cors, staticPath, interceptors: serverInterceptors, baseUrl: serverBaseUrl } = settings;

  server.set('json spaces', 2);

  const bodyParsers = express.Router();
  bodyParsers.use(bodyParser.urlencoded({ extended: false }));
  bodyParsers.use(bodyParser.json({ limit: '10mb' }));
  bodyParsers.use(bodyParser.text());
  bodyParsers.use(
    asyncHandler(async (request, _response, next) => {
      if (request.is('multipart/form-data')) {
        request.body = await parseRequestBody(toFetchRequest(request));
      }
      next();
    })
  );
  server.use((request, response, next) => {
    if (request.method === 'GET') return next();
    bodyParsers(request, response, next);
  });

  contextMiddleware(server, { ws });

  cookieParseMiddleware(server);

  if (cors) {
    corsMiddleware(server, cors);
  } else {
    noCorsMiddleware(server);
  }

  if (staticPath) {
    staticMiddleware(server, serverBaseUrl ?? '/', staticPath);
  }

  const { restRequestArtifacts, graphQLRequestArtifacts, wsRequestArtifacts } = components.reduce(
    (acc, component) => {
      const baseUrl = getBaseUrl(serverBaseUrl, component.baseUrl);

      component.configs.forEach((config) => {
        const isRest = 'kind' in config && config.kind === 'rest';
        if (isRest) {
          acc.restRequestArtifacts.push({
            baseUrl,
            method: config.method,
            path: config.path,
            data: config.data,
            match: config.match,
            settings: config.settings,
            weight: calculateMatchWeight(config.match),
            componentInterceptors: component.interceptors
          });
        }

        const isGraphql = 'operationType' in config && config.operationType !== 'subscription';
        if (isGraphql) {
          config.routes.forEach((route) => {
            acc.graphQLRequestArtifacts.push({
              baseUrl,
              operationType: config.operationType,
              identifier: config.identifier,
              config: route,
              weight: calculateMatchWeight(route.entities),
              componentInterceptors: component.interceptors
            });
          });
        }

        const isGraphqlSubscription =
          'operationType' in config && config.operationType === 'subscription';
        if (isGraphqlSubscription) {
          config.routes.forEach((route) => {
            acc.wsRequestArtifacts.push({
              type: 'graphql-ws',
              baseUrl,
              weight: calculateGraphqlTransportWsRouteConfigWeight(route),
              operationType: config.operationType,
              identifier: config.identifier,
              config: route,
              componentInterceptors: component.interceptors
            });
          });
        }

        const isWs = 'type' in config;
        if (isWs) {
          config.routes.forEach((route) => {
            acc.wsRequestArtifacts.push({
              baseUrl,
              type: config.type,
              config: route,
              weight: calculateMatchWeight(route.entities),
              componentInterceptors: component.interceptors
            } as WsRequestArtifact);
          });
        }
      });

      return acc;
    },
    {
      restRequestArtifacts: [] as RestRequestArtifact[],
      graphQLRequestArtifacts: [] as GraphQLRequestArtifact[],
      wsRequestArtifacts: [] as WsRequestArtifact[]
    }
  );

  const wsBaseUrls = [...new Set(wsRequestArtifacts.map((artifact) => artifact.baseUrl))];
  const originalListen = server.listen.bind(server);
  server.listen = ((...args: Parameters<typeof originalListen>) => {
    const httpServer = originalListen(...args);
    httpServer.on('upgrade', (request, socket, head) => {
      const [requestPathname] = request.url!.split('?');
      const shouldHandleUpgrade = wsBaseUrls.some((baseUrl) =>
        isPathWithinBaseUrl(requestPathname, baseUrl)
      );

      if (!shouldHandleUpgrade) {
        socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      ws.handleUpgrade(request, socket, head, (upgradedSocket) => {
        ws.emit('connection', upgradedSocket, request);
      });
    });
    return httpServer;
  }) as typeof server.listen;

  if (restRequestArtifacts.length) {
    createRestRoute({
      server,
      restRequestArtifacts: prepareRestRequestArtifacts(restRequestArtifacts),
      serverInterceptors
    });
  }

  if (graphQLRequestArtifacts.length) {
    createGraphQLRoute({
      server,
      graphQLRequestArtifacts: prepareGraphQLRequestArtifacts(graphQLRequestArtifacts),
      serverInterceptors
    });
  }

  if (wsRequestArtifacts.length) {
    createWsRoute({
      server: ws,
      wsRequestArtifacts: prepareWsRequestArtifacts(wsRequestArtifacts),
      serverInterceptors
    });
  }

  errorMiddleware(server);

  return server;
};
