import { mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: [
    '/images',
    {
      path: '/images',
      prefix: '/files'
    }
  ]
});

startMockServer(mockServerConfig);
