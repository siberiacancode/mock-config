import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      method: 'post',
      path: /^\/us(.+?)rs$/,
      routes: [
        {
          data: { id: 1, emoji: '🎉' }
        },
        {
          data: { id: 2, emoji: '🔥' },
          entities: {
            body: {
              emoji: '🔥'
            }
          }
        }
      ]
    },
    {
      method: 'post',
      path: '/users?',
      routes: [
        {
          data: { id: 1, emoji: '🎉' }
        },
        {
          data: { id: 2, emoji: '🔥' },
          entities: {
            body: {
              emoji: '🔥'
            }
          }
        }
      ]
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
