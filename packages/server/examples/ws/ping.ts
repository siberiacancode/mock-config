import { createMockServer, mock, nodeAdapter, ws } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/ws',
  configs: [
    ws.message(({ raw, isBinary, connection, broadcast }) => {
      if (!isBinary && raw === 'ping') {
        connection.send('pong');
        return;
      }

      broadcast(raw);
    })
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777);
