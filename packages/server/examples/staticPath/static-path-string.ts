import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: '/images'
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
