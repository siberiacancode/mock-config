import { mock, rest, startMockServer } from 'mock-config-server';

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

startMockServer(mockServerConfig);
