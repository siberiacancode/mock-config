import type { WsRequestInterceptorHandlerParams } from 'mock-config-server';

import { createMockServer, mock, nodeAdapter, ws } from 'mock-config-server';

const onRequest = (params: WsRequestInterceptorHandlerParams) => {
  console.log('WS event:', params.connection.id, params.request.url, params.event);
};

const onResponse = (data: unknown) => {
  console.log('WS response:', data);
  return data;
};

export const mockServerConfig = mock({
  baseUrl: '/ws',
  interceptors: [
    ws.request.all(onRequest),
    ws.request.open(onRequest),
    ws.request.close(onRequest),
    ws.request.error(onRequest),
    ws.request.message(onRequest),
    ws.request.raw(onRequest),
    ws.response.all(onResponse),
    ws.response.open(onResponse),
    ws.response.close(onResponse),
    ws.response.error(onResponse),
    ws.response.message(onResponse),
    ws.response.raw(onResponse)
  ],
  configs: [
    ws.connection(() => ({ type: 'connected' })),
    ws.message(({ raw, connection }) => connection.send(raw)),
    ws.close(() => ({ type: 'closed' })),
    ws.error(() => ({ type: 'error' }))
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777);
