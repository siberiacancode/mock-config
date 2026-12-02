import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    cors: {
      // origin: () => new Promise((res) => 'https://www.google.com')
      // origin: () => 'https://www.google.com'
      // origin: ['https://www.google.com']
      origin: 'https://www.google.com',
      methods: ['GET'],
      allowedHeaders: ['accept'],
      exposedHeaders: ['accept'],
      maxAge: 3600,
      credentials: true
    }
  },
  {
    configs: [
      {
        method: 'get',
        path: '/users',
        routes: [
          {
            data: [{ id: 1, emoji: '🎉' }]
          }
        ]
      },
      {
        method: 'delete',
        path: '/users/:id',
        routes: [
          {
            data: { succes: true }
          }
        ]
      }
    ]
  },
  {
    configs: [
      {
        operationType: 'query',
        identifier: 'GetUsers',
        routes: [
          {
            data: { data: { users: [{ id: 1, emoji: '🎉' }] } }
          }
        ]
      },
      {
        operationType: 'mutation',
        identifier: 'CreateUser',
        routes: [
          {
            data: { data: { createUser: { id: 1, emoji: '🎉' } } }
          }
        ]
      }
    ]
  }
);

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
