import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      operationType: 'mutation',
      identifier: /Create(User|Account)/,
      routes: [
        {
          data: { data: { createUserAccount: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { createUserAccount: { id: 2, emoji: '🔥' } } },
          entities: {
            variables: {
              emoji: '🔥'
            }
          }
        }
      ]
    },
    {
      operationType: 'mutation',
      identifier: /Delete(User|Account)/,
      routes: [
        {
          data: { data: { deleteUserAccount: { success: true } } }
        },
        {
          data: { data: { deleteUserAccount: { success: false } } },
          entities: {
            variables: {
              id: 2
            }
          }
        }
      ]
    },
    {
      operationType: 'mutation',
      identifier: /Change(User|Account)/,
      routes: [
        {
          data: { data: { changeUserAccount: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { changeUserAccount: { id: 2, emoji: '🔥' } } },
          entities: {
            variables: {
              id: 2,
              emoji: '🔥'
            }
          }
        }
      ]
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
