import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    graphql.query('GetUsers', { data: { users: [{ id: 1, emoji: '🎉' }] } }),
    graphql.query(
      'GetUsers',
      { data: { users: [{ id: 2, emoji: '🔥' }] } },
      {
        match: {
          queries: {
            emoji: '🔥'
          }
        }
      }
    ),
    graphql.query('GetUser', { data: { user: { id: 1, emoji: '🎉' } } }),
    graphql.query(
      'GetUser',
      { data: { user: { id: 2, emoji: '🔥' } } },
      {
        match: {
          variables: {
            id: 2
          }
        }
      }
    )
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
