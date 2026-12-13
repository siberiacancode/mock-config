import { createMockServer, graphql, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    configs: [
      rest.get('/users', [{ id: 1, emoji: '🎉' }]),
      rest.delete('/users/:id', { succes: true })
    ]
  },
  {
    configs: [
      graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } }),
      graphql.mutation('CreateUser', { data: { createUser: { id: 1, emoji: '🎉' } } })
    ]
  }
);

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
