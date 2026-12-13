import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    // ✅ important: The file path is resolved from the file system root.
    rest.get('/file', rest.file('/absolute/path/to/file'))
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
