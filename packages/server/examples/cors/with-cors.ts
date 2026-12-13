import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    cors: {
      origin: (request) =>
        new URL(request.url).pathname === '/users' ? 'https://www.google.com' : [],
      methods: ['GET'],
      allowedHeaders: ['accept'],
      exposedHeaders: ['accept'],
      maxAge: 3600,
      credentials: true
    }
  },
  {
    configs: [
      rest.get('/users', [{ id: 1, emoji: '🎉' }]),
      rest.delete('/users/:id', { succes: true })
    ]
  }
);

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
