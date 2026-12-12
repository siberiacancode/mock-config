import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.get('/users', [{ id: 1, emoji: '🎉' }]),
    rest.get('/users', [{ id: 2, emoji: '🔥' }], {
      match: {
        queries: {
          emoji: '🔥'
        }
      }
    }),
    rest.get(/^\/us(.+?)rs$/, [{ id: 1, emoji: '🎉' }]),
    rest.get(/^\/us(.+?)rs$/, [{ id: 2, emoji: '🔥' }], {
      match: {
        queries: {
          emoji: '🔥'
        }
      }
    }),
    rest.get('/user/:id', { id: 1, emoji: '🎉' }),
    rest.get(
      '/user/:id',
      { id: 2, emoji: '🔥' },
      {
        match: {
          params: {
            id: '2'
          }
        }
      }
    ),
    rest.get(/^\/users?\/2$/, { id: 2, emoji: '🔥' }),
    rest.get(/^\/users?\/\d+$/, { id: 1, emoji: '🎉' })
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
