import { graphql, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    cors: {
      // origin: () => new Promise((res) => 'https://www.google.com')
      // origin: () => 'https://www.google.com'
      // origin: ['https://www.google.com']
      origin: 'https://www.google.com',
      methods: ['GET'],
      allowedHeaders: ['accept'],
      exposedHeaders: ['accept'],
      maxAge: 3600,
      credentials: true
    }
  },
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
