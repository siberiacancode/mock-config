import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      operationType: 'mutation',
      identifier: 'CreateUser',
      routes: [
        {
          data: { data: { createUser: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { createUser: { id: 2, emoji: '🔥' } } },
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
      identifier: 'DeleteUser',
      routes: [
        {
          data: { data: { deleteUser: { success: true } } }
        },
        {
          data: { data: { deleteUser: { success: false } } },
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
      identifier: 'ChangeUser',
      routes: [
        {
          data: { data: { changeUser: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { changeUser: { id: 2, emoji: '🔥' } } },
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
