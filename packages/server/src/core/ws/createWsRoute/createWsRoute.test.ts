import type { AddressInfo } from 'ws';

import { once } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSocket, WebSocketServer } from 'ws';

import type {
  BaseServerConfig,
  BaseUrl,
  GraphQLIdentifier,
  GraphQLTransportWsOperationType,
  GraphqlTransportWsRequestArtifact,
  GraphqlTransportWsRouteConfig,
  WsRequestConfig,
  WsRequestInterceptor,
  WsResponseInterceptor
} from '@/utils/types';

import { prepareGraphQLRequestArtifacts } from '@/core/graphql';
import { ws as wsInterceptors } from '@/core/interceptors';
import { getBaseUrl, parseCookie, parseQuery } from '@/utils/helpers';

import { createMockServer } from '../../../server/createMockServer/createMockServer';
import { haveEntries } from '../../comparators';
import { ws } from '../../functions/ws/ws';
import { createWsRoute } from './createWsRoute';
import { calculateGraphqlTransportWsRouteConfigWeight } from './helpers';

export interface WsGraphqlTransportWsRequestConfig {
  identifier: GraphQLIdentifier;
  operationType: GraphQLTransportWsOperationType;
  routes: GraphqlTransportWsRouteConfig[];
  type: 'graphql-ws';
}

export interface WsConfig {
  baseUrl?: BaseUrl;
  configs: (WsGraphqlTransportWsRequestConfig | WsRequestConfig)[];
  interceptors?: (WsRequestInterceptor | WsResponseInterceptor)[];
}

const clients: WebSocket[] = [];
const servers: WebSocketServer[] = [];

const createServer = async (
  mockServerConfig: Pick<BaseServerConfig, 'baseUrl' | 'interceptors'> & {
    ws: WsConfig;
  }
) => {
  const { baseUrl, interceptors: serverInterceptors, ws } = mockServerConfig;
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });

  server.on('connection', (_, request) => {
    request.queries = parseQuery(request.url ?? '');
    request.cookies = parseCookie(request.headers.cookie ?? '');
    request.context = { broadcast: vi.fn() };
  });

  const configs = ws.configs.filter((config) => config.type !== 'graphql-ws');
  const artifacts: GraphqlTransportWsRequestArtifact[] = [];
  for (const config of ws.configs) {
    if (config.type !== 'graphql-ws') continue;
    for (const route of config.routes) {
      artifacts.push({
        baseUrl: getBaseUrl(baseUrl, ws.baseUrl),
        type: 'graphql-ws',
        operationType: 'subscription',
        identifier: config.identifier,
        config: route,
        weight: calculateGraphqlTransportWsRouteConfigWeight(route),
        componentInterceptors: ws.interceptors
      });
    }
  }

  createWsRoute({
    server,
    engine: createMockServer({
      settings: { baseUrl, interceptors: serverInterceptors },
      components: [{ ...ws, configs }]
    }),
    wsRequestArtifacts: prepareGraphQLRequestArtifacts(artifacts),
    serverInterceptors
  });

  servers.push(server);

  await once(server, 'listening');

  return {
    port: (server.address() as AddressInfo).port,
    server
  };
};

const collectMessages = async (client: WebSocket, timeout = 100) => {
  const messages: unknown[] = [];
  client.on('message', (raw) => messages.push(JSON.parse(raw.toString())));
  await new Promise((resolve) => {
    setTimeout(resolve, timeout);
  });
  return messages;
};

const connectClient = async (url: string, headers?: Record<string, string>) => {
  const client = new WebSocket(url, { headers });
  await once(client, 'open');
  clients.push(client);
  return client;
};

afterEach(async () => {
  await Promise.all(
    clients.splice(0).map(
      (client) =>
        new Promise<void>((resolve) => {
          if (client.readyState === WebSocket.CLOSED) {
            resolve();
            return;
          }

          client.once('close', () => resolve());
          client.close();
        })
    )
  );

  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        })
    )
  );
});

describe('createWsRoute: ws.graphql-transport-ws', () => {
  describe('protocol', () => {
    it('Should acknowledge connection_init', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(JSON.stringify({ type: 'connection_init' }));
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        type: 'connection_ack'
      });
    });

    it('Should respond with pong for ping', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(JSON.stringify({ type: 'ping' }));
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({ type: 'pong' });
    });

    it('Should ignore a client complete message', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(client);
      client.send(JSON.stringify({ id: 'sub-client-complete', type: 'complete' }));

      expect(await messagesPromise).toStrictEqual([]);
    });

    it('Should ignore a client pong message', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client, 200);

      client.send(JSON.stringify({ type: 'pong' }));

      expect(await messagesPromise).toStrictEqual([]);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('Should not call raw interceptors for a graphql-ws frame', async () => {
      const rawInterceptor = vi.fn();
      const messageInterceptor = vi.fn();

      const { port } = await createServer({
        interceptors: [
          wsInterceptors.request.raw(rawInterceptor),
          wsInterceptors.request.message(messageInterceptor)
        ],
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-raw-interceptor',
          type: 'subscribe',
          payload: { query: 'subscription Users { users { id } }', operationName: 'Users' }
        })
      );
      await once(client, 'message');

      expect(messageInterceptor).toBeCalledTimes(1);
      expect(rawInterceptor).toBeCalledTimes(0);
    });

    it('Should not run raw routes for a graphql-ws frame', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            ws.message(() => ({ source: 'raw' })),
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { source: 'subscription' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);
      const messagesPromise = collectMessages(client, 200);

      client.send(
        JSON.stringify({
          id: 'sub-raw-skip',
          type: 'subscribe',
          payload: { query: 'subscription Users { users { id } }', operationName: 'Users' }
        })
      );

      expect(await messagesPromise).toStrictEqual([
        { id: 'sub-raw-skip', type: 'next', payload: { data: { source: 'subscription' } } }
      ]);
    });

    it('Should ignore a subscription with an invalid query', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(client);
      client.send(
        JSON.stringify({
          id: 'sub-invalid',
          type: 'subscribe',
          payload: { query: 'subscription {' }
        })
      );

      expect(await messagesPromise).toStrictEqual([]);
    });
  });

  describe('routing', () => {
    it('Should match route configuration by baseUrl', async () => {
      const { port } = await createServer({
        ws: {
          baseUrl: '/graphql',
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^UsersByBaseUrl$/,
              routes: [{ data: { data: { source: 'baseUrl' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/graphql`);

      client.send(
        JSON.stringify({
          id: 'sub-base-url',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByBaseUrl { users { id } }',
            operationName: 'UsersByBaseUrl'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-base-url',
        type: 'next',
        payload: { data: { source: 'baseUrl' } }
      });
    });

    it('Should match config with operationName', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: 'UsersByOperation',
              routes: [{ data: { data: { source: 'operationName' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-operation-name',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByOperation { users { id } }',
            operationName: 'UsersByOperation'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-operation-name',
        type: 'next',
        payload: { data: { source: 'operationName' } }
      });
    });

    it('Should match config with query', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: 'subscription UsersByQuery { users { id } }',
              routes: [{ data: { data: { source: 'query' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-query',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByQuery { users { id } }',
            operationName: 'AnotherName'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-query',
        type: 'next',
        payload: { data: { source: 'query' } }
      });
    });

    it('Should match config with query regExp', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^subscription\s+UsersByQuery\{users\{id\}\}$/,
              routes: [{ data: { data: { source: 'queryRegExp' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-query-regexp',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByQuery { users { id } }',
            operationName: 'AnotherName'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-query-regexp',
        type: 'next',
        payload: { data: { source: 'queryRegExp' } }
      });
    });

    it('Should match config with operationName regExp', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^UsersBy(.+)$/g,
              routes: [{ data: { data: { source: 'operationNameRegExp' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-operation-name-regexp-1',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByOperation { users { id } }',
            operationName: 'UsersByOperation'
          }
        })
      );
      const [firstResponse] = await once(client, 'message');

      expect(JSON.parse(firstResponse.toString())).toStrictEqual({
        id: 'sub-operation-name-regexp-1',
        type: 'next',
        payload: { data: { source: 'operationNameRegExp' } }
      });

      client.send(
        JSON.stringify({
          id: 'sub-operation-name-regexp-2',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByAnotherOperation { users { id } }',
            operationName: 'UsersByAnotherOperation'
          }
        })
      );
      const [secondResponse] = await once(client, 'message');

      expect(JSON.parse(secondResponse.toString())).toStrictEqual({
        id: 'sub-operation-name-regexp-2',
        type: 'next',
        payload: { data: { source: 'operationNameRegExp' } }
      });
    });

    it('Should match config with query independent of spaces and new lines', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: 'subscription UsersByQuery { users { id } }',
              routes: [{ data: { data: { source: 'query' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-query',
          type: 'subscribe',
          payload: {
            query: 'subscription  UsersByQuery  {  users  {  id  }  }',
            operationName: 'AnotherName'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-query',
        type: 'next',
        payload: { data: { source: 'query' } }
      });
    });

    it('Should match config with eventName', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: 'users',
              routes: [{ data: { data: { source: 'eventName' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-event-name',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByEventName { users { id } }',
            operationName: 'AnotherName'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-event-name',
        type: 'next',
        payload: { data: { source: 'eventName' } }
      });
    });

    it('Should match config with eventName regExp', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^us(.+?)s$/,
              routes: [{ data: { data: { source: 'eventNameRegExp' } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-event-name-regexp',
          type: 'subscribe',
          payload: {
            query: 'subscription UsersByEventName { users { id } }',
            operationName: 'AnotherName'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-event-name-regexp',
        type: 'next',
        payload: { data: { source: 'eventNameRegExp' } }
      });
    });
  });

  describe('content', () => {
    it('Should support params.next from graphql subscription handler', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  data: ({ next }) => {
                    next({ data: { source: 'push' } });
                    return { data: { source: 'push' } };
                  }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-next',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-next',
        type: 'next',
        payload: { data: { source: 'push' } }
      });
    });

    it('Should support params.complete from graphql subscription handler', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  data: ({ complete }) => {
                    complete();
                    return { data: { source: 'should-not-send-next' } };
                  }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-server-complete',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-server-complete',
        type: 'complete'
      });
    });

    it('Should not complete a subscription twice', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  data: ({ complete }) => {
                    complete();
                    complete();

                    return { data: { ok: true } };
                  }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(client);
      client.send(
        JSON.stringify({
          id: 'sub-double-complete',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );

      expect(await messagesPromise).toStrictEqual([
        { id: 'sub-double-complete', type: 'complete' }
      ]);
    });

    it('Should not push next payload after complete', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  data: ({ complete, next }) => {
                    complete();
                    next({ data: { ok: true } });

                    return { data: { ok: true } };
                  }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(client);
      client.send(
        JSON.stringify({
          id: 'sub-next-after-complete',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );

      expect(await messagesPromise).toStrictEqual([
        { id: 'sub-next-after-complete', type: 'complete' }
      ]);
    });
  });

  describe('subscription variables', () => {
    it('Should match a GraphQL subscription by variables', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  entities: {
                    variables: { room: 'public' }
                  },
                  data: { data: { ok: true } }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-variables',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users',
            variables: { room: 'public' }
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-variables',
        type: 'next',
        payload: { data: { ok: true } }
      });
    });

    it('Should match a subscription route by variables comparator', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  entities: { variables: haveEntries({ room: 'public' }) },
                  data: { data: { ok: true } }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-comparator',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users',
            variables: { room: 'public', page: 1 }
          }
        })
      );
      const [response] = await once(client, 'message');

      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-comparator',
        type: 'next',
        payload: { data: { ok: true } }
      });
    });

    it('Should not respond when subscription variables do not match', async () => {
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  entities: { variables: { room: 'public' } },
                  data: { data: { ok: true } }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const messagesPromise = collectMessages(client);
      client.send(
        JSON.stringify({
          id: 'sub-unmatched',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users',
            variables: { room: 'private' }
          }
        })
      );

      expect(await messagesPromise).toStrictEqual([]);
    });
  });

  describe('interceptors', () => {
    it('Should call graphql subscription component interceptors', async () => {
      const componentRequestInterceptor = vi.fn();

      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ],
          interceptors: [wsInterceptors.request.message(componentRequestInterceptor)]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-interceptors',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );
      await once(client, 'message');

      expect(componentRequestInterceptor).toBeCalledTimes(1);
    });

    it('Should call server interceptors once for a graphql subscription message', async () => {
      const allInterceptor = vi.fn();
      const messageInterceptor = vi.fn();

      const { port } = await createServer({
        interceptors: [
          wsInterceptors.request.all(allInterceptor),
          wsInterceptors.request.message(messageInterceptor)
        ],
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [{ data: { data: { ok: true } } }]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      client.send(
        JSON.stringify({
          id: 'sub-server-interceptors',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );
      await once(client, 'message');

      // ✅ important: ws.request.all also fires on open, so one open plus one message
      expect(allInterceptor).toBeCalledTimes(2);
      expect(messageInterceptor).toBeCalledTimes(1);
    });
  });

  describe('settings', () => {
    it('Should delay graphql subscription response by route setting', async () => {
      const delay = 100;
      const { port } = await createServer({
        ws: {
          configs: [
            {
              type: 'graphql-ws',
              operationType: 'subscription',
              identifier: /^Users$/,
              routes: [
                {
                  settings: { delay },
                  data: { data: { ok: true } }
                }
              ]
            }
          ]
        }
      });
      const client = await connectClient(`ws://127.0.0.1:${port}/`);

      const startTime = performance.now();
      client.send(
        JSON.stringify({
          id: 'sub-delay',
          type: 'subscribe',
          payload: {
            query: 'subscription Users { users { id } }',
            operationName: 'Users'
          }
        })
      );
      const [response] = await once(client, 'message');
      const endTime = performance.now();

      expect(Math.ceil(endTime - startTime)).toBeGreaterThanOrEqual(delay);
      expect(JSON.parse(response.toString())).toStrictEqual({
        id: 'sub-delay',
        type: 'next',
        payload: { data: { ok: true } }
      });
    });
  });
});
