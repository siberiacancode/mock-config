import { graphql, mock, startMockServer } from 'mock-config-server';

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

startMockServer(mockServerConfig);
