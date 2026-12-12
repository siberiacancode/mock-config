import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.delete('/user/:id', { success: true }),
    rest.delete(
      '/user/:id',
      { success: false },
      {
        match: {
          params: {
            id: '2'
          }
        }
      }
    ),
    rest.delete(/^\/users?\/2$/, { success: false }),
    rest.delete(/^\/users?\/\d+$/, { success: true })
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
