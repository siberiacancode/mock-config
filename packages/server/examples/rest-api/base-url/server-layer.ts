import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    baseUrl: '/api'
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
      }
    ]
  }
);

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
