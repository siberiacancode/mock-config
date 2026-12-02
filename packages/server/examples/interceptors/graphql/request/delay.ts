import { createMockServer, http, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all(async (params) => {
        await params.setDelay(1000);
      })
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
      }
    ]
  }
);

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
