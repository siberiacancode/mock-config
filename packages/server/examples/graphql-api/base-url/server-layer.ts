import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    baseUrl: '/graphql'
  },
  {
    configs: [graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } })]
  }
);

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
