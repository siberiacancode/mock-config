import { mock, rest, startMockServer } from 'mock-config-server';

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

startMockServer(mockServerConfig);
