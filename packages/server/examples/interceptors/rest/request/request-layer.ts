import { createMockServer, http, mock, startMockServer } from 'mock-config-server';

// Request and route interceptors are configured on the containing component in the current API.
export const mockServerConfig = mock({
  interceptors: [
    http.request.all((params) => {
      console.log(params.getHeaders());
    })
  ],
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
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
