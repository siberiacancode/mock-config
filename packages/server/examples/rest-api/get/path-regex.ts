import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      method: 'get',
      path: '/users',
      routes: [
        {
          data: [{ id: 1, emoji: '🎉' }]
        },
        {
          data: [{ id: 2, emoji: '🔥' }],
          entities: {
            queries: {
              emoji: '🔥'
            }
          }
        }
      ]
    },
    {
      method: 'get',
      path: /^\/us(.+?)rs$/,
      routes: [
        {
          data: [{ id: 1, emoji: '🎉' }]
        },
        {
          data: [{ id: 2, emoji: '🔥' }],
          entities: {
            queries: {
              emoji: '🔥'
            }
          }
        }
      ]
    },
    {
      method: 'get',
      path: '/users?/:id',
      routes: [
        {
          data: { id: 1, emoji: '🎉' }
        },
        {
          data: { id: 2, emoji: '🔥' },
          entities: {
            params: {
              id: 2
            }
          }
        }
      ]
    },
    {
      method: 'get',
      path: /\/users?\/\d+/,
      routes: [
        {
          data: { id: 1, emoji: '🎉' }
        },
        {
          data: { id: 2, emoji: '🔥' },
          entities: {
            params: {
              id: 2
            }
          }
        }
      ]
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
