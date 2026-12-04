import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      operationType: 'query',
      identifier: /Get(Users|Accounts)/,
      routes: [
        {
          data: { data: { usersAccounts: [{ id: 1, emoji: '🎉' }] } }
        },
        {
          data: { data: { usersAccounts: [{ id: 2, emoji: '🔥' }] } },
          entities: {
            queries: {
              emoji: '🔥'
            }
          }
        }
      ]
    },
    {
      operationType: 'query',
      identifier: /Get(User|Account)/,
      routes: [
        {
          data: { data: { userAccount: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { userAccount: { id: 2, emoji: '🔥' } } },
          entities: {
            variables: {
              id: 2
            }
          }
        }
      ]
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
