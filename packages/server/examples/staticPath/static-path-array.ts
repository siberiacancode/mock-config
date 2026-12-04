import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: [
    '/images',
    {
      path: '/images',
      prefix: '/files'
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
