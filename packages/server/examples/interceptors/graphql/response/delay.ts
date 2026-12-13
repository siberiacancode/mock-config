import { createMockServer, graphql, http, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.response.all(async (response, params) => {
        await params.setDelay(1000);
        return response;
      })
    ]
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
