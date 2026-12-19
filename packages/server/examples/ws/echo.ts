import { createMockServer, mock, nodeAdapter, ws } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/ws',
  configs: [
    ws.connection(() => ({ type: 'connected' })),
    ws.message(({ raw, connection }) => connection.send(raw))
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777);
