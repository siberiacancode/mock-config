import { http, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all(async (params) => {
        await params.setDelay(1000);
      })
    ]
  },
  {
    configs: [rest.get('/users', [{ id: 1, emoji: '🎉' }])]
  }
);

startMockServer(mockServerConfig);
