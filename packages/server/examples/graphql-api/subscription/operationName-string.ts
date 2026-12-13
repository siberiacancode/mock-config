import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/graphql',
  configs: [
    graphql.subscription('OnMessage', ({ variables, next, complete }) => {
      next({ data: { messageAdded: { room: variables.room, text: 'hello' } } });
      complete();
    })
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
