import { graphql, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    baseUrl: '/api'
  },
  {
    configs: [
      rest.get('/users', [{ id: 1, emoji: '🎉' }]),
      graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })
    ]
  }
);

startMockServer(mockServerConfig);
