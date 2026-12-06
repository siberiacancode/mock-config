import { http, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.response.all((data, params) => {
        console.log(data);
        console.log(params.getResponseHeaders());
        return data;
      })
    ]
  },
  {
    configs: [rest.get('/users', [{ id: 1, emoji: '🎉' }])]
  }
);

startMockServer(mockServerConfig);
