import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/graphql',
  configs: [
    graphql.subscription(/^On(Message|Notification)$/, {
      data: { message: 'Hello from subscription' }
    })
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
