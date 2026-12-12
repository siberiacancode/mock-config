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
    rest.get('/users/:id', { id: 1, emoji: '🎉' }),
    rest.get(
      '/users/:id',
      { id: 2, emoji: '🔥' },
      {
        match: {
          params: {
            id: '2'
          }
        }
      }
    )
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
