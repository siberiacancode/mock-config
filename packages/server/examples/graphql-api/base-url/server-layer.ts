import { graphql, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    baseUrl: '/graphql'
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

startMockServer(mockServerConfig);
