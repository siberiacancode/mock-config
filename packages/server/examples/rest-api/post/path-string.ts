import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.post('/users', ({ body, setCookie }) => {
      const response = Response.json({ id: 1, emoji: body.emoji }, { status: 201 });
      setCookie(response, 'user', '1', { httpOnly: true });
      return response;
    }),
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

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
