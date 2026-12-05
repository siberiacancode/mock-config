import { mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  staticPath: '/images'
});

startMockServer(mockServerConfig);
