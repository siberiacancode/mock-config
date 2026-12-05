import type { HttpRequestInterceptorHandlerParams } from 'mock-config-server';

import { graphql, mock, startMockServer } from 'mock-config-server';

const onRequest = (params: HttpRequestInterceptorHandlerParams) => {
  console.log('GraphQL request:', params.request.api.type);
};

const onResponse = (data: unknown) => {
  console.log('GraphQL response:', data);
  return data;
};

export const mockServerConfig = mock({
  baseUrl: '/graphql',
  interceptors: [
    graphql.request.all(onRequest),
    graphql.request.query(onRequest),
    graphql.request.mutation(onRequest),
    graphql.request.subscription(() => console.log('Subscription request')),
    graphql.response.all(onResponse),
    graphql.response.query(onResponse),
    graphql.response.mutation(onResponse),
    graphql.response.subscription(onResponse)
  ],
  configs: [
    graphql.query('GetItem', { data: { item: { id: 1 } } }),
    graphql.mutation('UpdateItem', { data: { updateItem: { id: 1 } } }),
    graphql.subscription('OnItem', { data: { item: { id: 1 } } })
  ]
});

startMockServer(mockServerConfig);
