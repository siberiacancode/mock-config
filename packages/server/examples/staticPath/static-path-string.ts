import { createMockServer, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: '/images'
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
