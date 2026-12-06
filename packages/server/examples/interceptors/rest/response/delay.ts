import { http, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.response.all(async (data, params) => {
        await params.setDelay(1000);
        return data;
      })
    ]
  },
  {
    configs: [rest.get('/users', [{ id: 1, emoji: '🎉' }])]
  }
);

startMockServer(mockServerConfig);
