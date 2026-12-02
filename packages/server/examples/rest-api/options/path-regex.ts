import { createMockServer, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    {
      method: 'options',
      path: '/users?',
      routes: [
        {
          data: { success: true }
        },
        {
          data: { success: false },
          entities: {
            headers: {
              cors: true
            }
          }
        }
      ]
    },
    {
      method: 'options',
      path: /^\/us(.+?)rs$/,
      routes: [
        {
          data: { success: true }
        },
        {
          data: { success: false },
          entities: {
            headers: {
              cors: true
            }
          }
        }
      ]
    }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
