import type { Mock } from 'vitest';

import bodyParser from 'body-parser';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import type {
  BaseServerConfig,
  BaseUrl,
  Data,
  HttpRequestInterceptor,
  HttpResponseInterceptor,
  OldRestDataResponseFunction,
  RestEntitiesByEntityName,
  RestMethod,
  RestRequestArtifact,
  RestRequestConfig,
  RestSettings
} from '@/utils/types';

import { rest as restInterceptors } from '@/core/interceptors';
import { calculateMatchWeight, getBaseUrl, parseCookie } from '@/utils/helpers';

import { createRestRoute } from './createRestRoute';
import { prepareRestRequestArtifacts } from './helpers';

interface RestConfig {
  baseUrl?: BaseUrl;
  configs: (Pick<RestRequestConfig, 'method' | 'path'> & {
    routes: {
      data: Data | OldRestDataResponseFunction;
      match?: RestEntitiesByEntityName;
      settings?: RestSettings;
    }[];
  })[];
  interceptors?: (HttpRequestInterceptor | HttpResponseInterceptor)[];
}

const createServer = (
  mockServerConfig: Pick<BaseServerConfig, 'baseUrl' | 'interceptors'> & {
    rest: RestConfig;
  }
) => {
  const { baseUrl, rest, interceptors } = mockServerConfig;
  const server = express();

  // ✅ important: contextMiddleware does it in real server, tests use bare express app
  server.use((request, _, next) => {
    request.context = { broadcast: vi.fn() };
    request.queries = request.query as Record<string, string | string[]>;
    request.cookies = parseCookie(request.headers.cookie ?? '');
    next();
  });

  server.use(bodyParser.json());

  createRestRoute({
    server,
    restRequestArtifacts: prepareRestRequestArtifacts(
      rest.configs.reduce((acc, config) => {
        config.routes.forEach((route) => {
          acc.push({
            baseUrl: getBaseUrl(baseUrl, rest?.baseUrl),
            method: config.method,
            path: config.path,
            data: route.data,
            match: route.match,
            settings: route.settings,
            weight: calculateMatchWeight(route.match),
            componentInterceptors: rest.interceptors
          });
        });

        return acc;
      }, [] as RestRequestArtifact[])
    ),
    serverInterceptors: interceptors
  });

  return server;
};

describe('createRestRoutes: routing', () => {
  it('Should set Cache-Control to no-store', async () => {
    const server = createServer({
      rest: {
        configs: [
          {
            path: '/users',
            method: 'get',
            routes: [{ data: { name: 'John', surname: 'Doe' } }]
          }
        ]
      }
    });

    const response = await request(server).get('/users');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  const methodsWithoutCacheControlHeader: Exclude<RestMethod, 'get'>[] = [
    'post',
    'put',
    'patch',
    'delete',
    'options'
  ];
  methodsWithoutCacheControlHeader.forEach((methodWithoutCacheControlHeader) => {
    it(`Should do not have response Cache-Control header if method is ${methodWithoutCacheControlHeader}`, async () => {
      const server = createServer({
        rest: {
          configs: [
            {
              path: '/users',
              method: methodWithoutCacheControlHeader,
              routes: [{ data: { name: 'John', surname: 'Doe' } }]
            }
          ]
        }
      });

      const response = await request(server)[methodWithoutCacheControlHeader]('/users');
      expect(response.headers['cache-control']).toBe(undefined);
    });
  });
});

describe('createRestRoutes: content', () => {
  it('Should broadcast payload from the data function', async () => {
    const server = createServer({
      rest: {
        configs: [
          {
            path: '/users',
            method: 'get',
            routes: [
              {
                data: ({ request, broadcast }) => {
                  broadcast({ message: 'hello' });

                  return {
                    broadcasted: (request.context.broadcast as unknown as Mock).mock.calls[0][0]
                  };
                }
              }
            ]
          }
        ]
      }
    });

    const response = await request(server).get('/users');

    expect(response.body).toStrictEqual({ broadcasted: { message: 'hello' } });
  });

  it('Should not send data when the data function has already sent the response', async () => {
    const server = createServer({
      rest: {
        configs: [
          {
            path: '/users',
            method: 'get',
            routes: [
              {
                data: ({ response }) => {
                  response.send('from data');

                  return { name: 'John', surname: 'Doe' };
                }
              }
            ]
          }
        ]
      }
    });

    const response = await request(server).get('/users');

    expect(response.statusCode).toBe(200);
    expect(response.text).toBe('from data');
  });
});

describe('createRestRoutes: interceptors', () => {
  it('Should call interceptors in order: component request -> component response -> server response', async () => {
    const componentRequestInterceptor = vi.fn();
    const componentResponseInterceptor = vi.fn((data) => data);
    const serverResponseInterceptor = vi.fn((data) => data);

    const server = createServer({
      // ✅ important: server request interceptors are called by middleware, not by route
      interceptors: [restInterceptors.response.post(serverResponseInterceptor)],
      rest: {
        interceptors: [
          restInterceptors.request.post(componentRequestInterceptor),
          restInterceptors.response.post(componentResponseInterceptor)
        ],
        configs: [
          {
            path: '/users',
            method: 'post',
            routes: [
              {
                match: {
                  body: {
                    key1: 'value1',
                    key2: 'value2'
                  }
                },
                data: { name: 'John', surname: 'Doe' }
              }
            ]
          }
        ]
      }
    });

    await request(server)
      .post('/users')
      .set('Content-Type', 'application/json')
      .send({ key1: 'value1', key2: 'value2' });

    expect(componentRequestInterceptor).toBeCalledTimes(1);
    expect(componentResponseInterceptor).toBeCalledTimes(1);
    expect(serverResponseInterceptor).toBeCalledTimes(1);
    expect(componentRequestInterceptor.mock.invocationCallOrder[0]).toBeLessThan(
      componentResponseInterceptor.mock.invocationCallOrder[0]
    );
    expect(componentResponseInterceptor.mock.invocationCallOrder[0]).toBeLessThan(
      serverResponseInterceptor.mock.invocationCallOrder[0]
    );
  });

  it('Should not send data when a response interceptor has already sent the response', async () => {
    const server = createServer({
      rest: {
        interceptors: [
          restInterceptors.response.get((data, { response }) => {
            response.send('from interceptor');
            return data;
          })
        ],
        configs: [
          {
            path: '/users',
            method: 'get',
            routes: [{ data: { name: 'John', surname: 'Doe' } }]
          }
        ]
      }
    });

    const response = await request(server).get('/users');

    expect(response.statusCode).toBe(200);
    expect(response.text).toBe('from interceptor');
  });
});
