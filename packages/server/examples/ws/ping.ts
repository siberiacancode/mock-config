import { mock, startMockServer, ws } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/ws',
  configs: [
    ws.message({
      match: { isBinary: false, raw: (raw) => raw === 'ping' },
      handler: () => ({ type: 'pong' })
    })
  ]
});

startMockServer(mockServerConfig);
