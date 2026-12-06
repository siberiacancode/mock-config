import { http, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all((params) => {
        console.log(params.getHeaders());
      })
    ]
  },
  {
    configs: [rest.get('/users', [{ id: 1, emoji: '🎉' }])]
  }
);

startMockServer(mockServerConfig);
