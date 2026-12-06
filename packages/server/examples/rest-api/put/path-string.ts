import { mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.put('/users/:id', { id: 1, emoji: '🎉' }),
    rest.put(
      '/users/:id',
      { id: 2, emoji: '🔥' },
      {
        match: {
          params: {
            id: '2'
          },
          body: {
            emoji: '🔥'
          }
        }
      }
    )
  ]
});

startMockServer(mockServerConfig);
