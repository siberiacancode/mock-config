import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.delete('/users/:id', { success: true }),
    rest.delete(
      '/users/:id',
      { success: false },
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
