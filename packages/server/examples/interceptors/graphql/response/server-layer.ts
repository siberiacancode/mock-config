import { graphql, http, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.response.all(async (response, { log }) => {
        await log();
        return response;
      })
    ]
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

startMockServer(mockServerConfig);
