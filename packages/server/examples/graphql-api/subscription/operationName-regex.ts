import { graphql, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/graphql',
  configs: [
    graphql.subscription(/^On(Message|Notification)$/, {
      data: { message: 'Hello from subscription' }
    })
  ]
});

startMockServer(mockServerConfig);
