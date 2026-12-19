import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    graphql.query(/^Get(Users|Accounts)$/, { data: { usersAccounts: [{ id: 1, emoji: '🎉' }] } }),
    graphql.query(
      /^Get(Users|Accounts)$/,
      { data: { usersAccounts: [{ id: 2, emoji: '🔥' }] } },
      {
        match: {
          queries: {
            emoji: '🔥'
          }
        }
      }
    ),
    graphql.query(/^Get(User|Account)$/, { data: { userAccount: { id: 1, emoji: '🎉' } } }),
    graphql.query(
      /^Get(User|Account)$/,
      { data: { userAccount: { id: 2, emoji: '🔥' } } },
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
