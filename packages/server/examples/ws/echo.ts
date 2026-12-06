import { mock, startMockServer, ws } from 'mock-config-server';

export const mockServerConfig = mock({
  baseUrl: '/ws',
  configs: [
    ws.connection(() => ({ type: 'connected' })),
    ws.message((params) => ({ type: 'echo', message: params.raw.toString() }))
  ]
});

startMockServer(mockServerConfig);
