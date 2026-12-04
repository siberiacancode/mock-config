import { createMockServer, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    // The file path is resolved from the file system root.
    rest.get('/file', rest.file('/absolute/path/to/file'))
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
