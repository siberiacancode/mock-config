import { createMockServer, http, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.response.all(async (response, params) => {
        await params.setDelay(1000);
        return response;
      })
    ]
  },
  {
    configs: [rest.get('/users', [{ id: 1, emoji: '🎉' }])]
  }
);

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
