import type { HttpRequestInterceptorHandlerParams } from 'mock-config-server';

import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

const onRequest = (operation: string) => (params: HttpRequestInterceptorHandlerParams) => {
  console.log(`GraphQL ${operation} request:`, params.request.method);
};

const onResponse = (operation: string) => (response: Response) => {
  console.log(`GraphQL ${operation} response:`, response.status);
  return response;
};

export const mockServerConfig = mock({
  baseUrl: '/graphql',
  interceptors: [
    graphql.request.all(onRequest('all')),
    graphql.request.query(onRequest('query')),
    graphql.request.mutation(onRequest('mutation')),
    graphql.response.all(onResponse('all')),
    graphql.response.query(onResponse('query')),
    graphql.response.mutation(onResponse('mutation'))
  ],
  configs: [
    graphql.query('GetItem', { data: { item: { id: 1 } } }),
    graphql.mutation('UpdateItem', { data: { updateItem: { id: 1 } } })
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
