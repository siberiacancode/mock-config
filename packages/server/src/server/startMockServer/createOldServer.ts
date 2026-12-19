import type { Express } from 'express';

import bodyParser from 'body-parser';
import express from 'express';
import { WebSocketServer } from 'ws';

import type { MockServerConfig, RestRequestArtifact } from '@/utils/types';

import {
  contextMiddleware,
  cookieParseMiddleware,
  corsMiddleware,
  errorMiddleware,
  staticMiddleware
} from '@/core/middlewares';
import { createRestRoute, prepareRestRequestArtifacts } from '@/core/rest';
import { asyncHandler, calculateMatchWeight, getBaseUrl, parseRequestBody } from '@/utils/helpers';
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

  corsMiddleware(server, cors);

  if (staticPath) {
    staticMiddleware(server, serverBaseUrl ?? '/', staticPath);
  }

  const restRequestArtifacts: RestRequestArtifact[] = [];
  for (const component of components) {
    const baseUrl = getBaseUrl(serverBaseUrl, component.baseUrl);
    for (const config of component.configs) {
      if (config.kind !== 'rest') continue;
      restRequestArtifacts.push({
        ...config,
        baseUrl,
        weight: calculateMatchWeight(config.match),
        componentInterceptors: component.interceptors
      });
    }
  }

  if (restRequestArtifacts.length) {
    createRestRoute({
      server,
      restRequestArtifacts: prepareRestRequestArtifacts(restRequestArtifacts),
      serverInterceptors
    });
  }

  errorMiddleware(server);

  return server;
};
