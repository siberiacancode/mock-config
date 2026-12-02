import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      operationType: 'query',
      identifier: 'GetUsers',
      routes: [
        {
          data: { data: { users: [{ id: 1, emoji: '🎉' }] } }
        },
        {
          data: { data: { users: [{ id: 2, emoji: '🔥' }] } },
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
      identifier: 'GetUser',
      routes: [
        {
          data: { data: { user: { id: 1, emoji: '🎉' } } }
        },
        {
          data: { data: { user: { id: 2, emoji: '🔥' } } },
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
