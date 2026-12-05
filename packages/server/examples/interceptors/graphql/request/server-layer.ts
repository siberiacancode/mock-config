import { graphql, http, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all((params) => {
        console.log(params.getHeaders());
      })
    ]
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

startMockServer(mockServerConfig);
