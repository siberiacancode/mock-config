import { createMockServer, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: [
    '/images',
    {
      path: '/images',
      prefix: '/files'
    }
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
