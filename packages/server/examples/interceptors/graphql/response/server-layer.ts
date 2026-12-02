import { createMockServer, http, mock, startMockServer } from 'mock-config-server';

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
