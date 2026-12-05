import { mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.post('/users', { id: 1, emoji: '🎉' }),
    rest.post(
      '/users',
      { id: 2, emoji: '🔥' },
      {
        match: {
          body: {
            emoji: '🔥'
          }
        }
      }
    )
  ]
});

startMockServer(mockServerConfig);
