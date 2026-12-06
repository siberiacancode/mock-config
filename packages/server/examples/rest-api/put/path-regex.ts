import { mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.put<{ body: { emoji?: string } }>(/^\/users?\/\d+$/, (params) => {
      const id = params.request.path.match(/\/(\d+)$/)?.[1];

      if (id === '2' && params.request.body?.emoji === '🔥') {
        return { id: 2, emoji: '🔥' };
      }

      return { id: 1, emoji: '🎉' };
    })
  ]
});

startMockServer(mockServerConfig);
