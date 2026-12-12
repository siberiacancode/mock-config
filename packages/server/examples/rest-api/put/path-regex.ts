import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.put<{ body: { emoji?: string } }>(/^\/users?\/\d+$/, ({ request, body }) => {
      const id = new URL(request.url).pathname.match(/\/(\d+)$/)?.[1];

      if (id === '2' && body?.emoji === '🔥') {
        return Response.json({ id: 2, emoji: '🔥' });
      }

      return Response.json({ id: 1, emoji: '🎉' });
    })
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
