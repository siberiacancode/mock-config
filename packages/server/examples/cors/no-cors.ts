import { graphql, mock, rest, startMockServer } from 'mock-config-server';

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

startMockServer(mockServerConfig);
