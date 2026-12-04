import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    baseUrl: '/graphql'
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
      }
    ]
  }
);

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
