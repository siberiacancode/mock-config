import { createMockServer, mock, rest, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    // The file path is resolved relative to the current working directory.
    rest.get('/file', rest.file('./relative/path/to/file'))
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
