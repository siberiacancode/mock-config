import { createMockServer, http, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock(
  {
    interceptors: [
      http.request.all((params) => {
        console.log(params.request.headers);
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
