import { createMockServer, graphql, http, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all((params) => {
        console.log(params.request.headers);
      })
    ]
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
