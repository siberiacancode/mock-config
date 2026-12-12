import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.patch('/user/:id', { id: 1, emoji: '🎉' }),
    rest.patch(
      '/user/:id',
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
    ),
    rest.patch(/^\/users?\/\d+$/, { id: 1, emoji: '🎉' }),
    rest.patch(/^\/users?\/2$/, { id: 2, emoji: '🔥' }, { match: { body: { emoji: '🔥' } } })
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
