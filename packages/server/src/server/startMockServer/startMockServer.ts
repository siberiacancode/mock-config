import color from 'ansi-colors';

import type { MockServerConfig } from '@/utils/types';

import { destroyerMiddleware } from '@/core/middlewares';
import { DEFAULT } from '@/utils/constants';

import { createOldServer } from './createOldServer';

export const startMockServer = (mockServerConfig: MockServerConfig) => {
  const mockServer = createOldServer(mockServerConfig);

  const { host = DEFAULT.HOST, port = DEFAULT.PORT } = mockServerConfig.settings;

  const server = mockServer.listen(port, host, () => {
    const address = server.address();
    const serverPort = address && typeof address !== 'string' ? address.port : port;
    const serverHost = host.includes(':') ? `[${host}]` : host;
    console.info(color.green(`🎉 Mock Server is running at http://${serverHost}:${serverPort}`));
  });

  // ✅ important: add destroy method for closing keep-alive connections after server shutdown
  return destroyerMiddleware(server);
};
