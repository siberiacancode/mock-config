import color from 'ansi-colors';

import type { MockServerConfig } from '@/utils/types';

import { DEFAULT } from '@/utils/constants';

import { createMockServer } from '../createMockServer/createMockServer';
import { nodeAdapter } from '../nodeAdapter/nodeAdapter';

export const startMockServer = (mockServerConfig: MockServerConfig) => {
  const engine = createMockServer(mockServerConfig);
  const server = nodeAdapter(engine);

  const { host = DEFAULT.HOST, port = DEFAULT.PORT } = mockServerConfig.settings;

  server.listen(port, host, () => {
    const address = server.address();
    const serverPort = address && typeof address !== 'string' ? address.port : port;
    const serverHost = host.includes(':') ? `[${host}]` : host;
    console.info(color.green(`🎉 Mock Server is running at http://${serverHost}:${serverPort}`));
  });

  return server;
};
