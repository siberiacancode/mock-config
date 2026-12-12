import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.post(/^\/us(.+?)rs$/, { id: 1, emoji: '🎉' }),
    rest.post(
      /^\/us(.+?)rs$/,
      { id: 2, emoji: '🔥' },
      {
        match: {
          body: {
            emoji: '🔥'
          }
        }
      }
    ),
    rest.post(/^\/users?$/, { id: 1, emoji: '🎉' }),
    rest.post(
      /^\/users?$/,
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

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
