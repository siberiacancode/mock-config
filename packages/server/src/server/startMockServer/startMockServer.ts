import color from 'ansi-colors';

import type { MockServerConfig, MockServerEngine, MockServerSettings } from '@/utils/types';

import { DEFAULT } from '@/utils/constants';

import { createMockServer } from '../createMockServer/createMockServer';
import { nodeAdapter } from '../nodeAdapter/nodeAdapter';

export const listen = (
  engine: MockServerEngine,
  { host = DEFAULT.HOST, port = DEFAULT.PORT }: MockServerSettings
) => {
  const server = nodeAdapter(engine);

  server.listen(port, host, () => {
    const address = server.address();
    const serverPort = address && typeof address !== 'string' ? address.port : port;
    const serverHost = host.includes(':') ? `[${host}]` : host;
    console.info(color.green(`🎉 Mock Server is running at http://${serverHost}:${serverPort}`));
  });

  return server;
};

export const startMockServer = (config: MockServerConfig) =>
  listen(createMockServer(config), config.settings);
