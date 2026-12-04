import { createMockServer, http, mock, startMockServer } from 'mock-config-server';

// Request and route interceptors are configured on the containing component in the current API.
export const mockServerConfig = mock({
  interceptors: [
    http.response.all((data, params) => {
      console.log(data);
      console.log(params.getResponseHeaders());
      return data;
    })
  ],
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
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
