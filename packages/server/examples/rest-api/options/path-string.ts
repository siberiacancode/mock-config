import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    rest.options('/users', { success: true }),
    rest.options(
      '/users',
      { success: false },
      {
        match: {
          headers: {
            cors: 'true'
          }
        }
      }
    )
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
