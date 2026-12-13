import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    // ✅ important: The file path is resolved relative to the current working directory.
    rest.get('/file', rest.file('./relative/path/to/file'))
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
