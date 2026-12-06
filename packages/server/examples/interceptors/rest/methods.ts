import type { HttpRequestInterceptorHandlerParams } from 'mock-config-server';

import { mock, rest, startMockServer } from 'mock-config-server';

const onRequest = (params: HttpRequestInterceptorHandlerParams) => {
  console.log('REST request:', params.request.method);
};

const onResponse = (data: unknown) => {
  console.log('REST response:', data);
  return data;
};

export const mockServerConfig = mock({
  interceptors: [
    rest.request.all(onRequest),
    rest.request.get(onRequest),
    rest.request.post(onRequest),
    rest.request.put(onRequest),
    rest.request.patch(onRequest),
    rest.request.delete(onRequest),
    rest.request.options(onRequest),
    rest.response.all(onResponse),
    rest.response.get(onResponse),
    rest.response.post(onResponse),
    rest.response.put(onResponse),
    rest.response.patch(onResponse),
    rest.response.delete(onResponse),
    rest.response.options(onResponse)
  ],
  configs: [
    rest.get('/item', { id: 1 }),
    rest.post('/item', { id: 1 }),
    rest.put('/item', { id: 1 }),
    rest.patch('/item', { id: 1 }),
    rest.delete('/item', { success: true }),
    rest.options('/item', { methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  ]
});

startMockServer(mockServerConfig);
