#!/usr/bin/env node

import { getPort } from 'get-port-please';
import { once } from 'node:events';

import type { MockServerConfig } from '@/utils/types';

import { createMockServer, listen } from '@/server';
import { DEFAULT } from '@/utils/constants';

import type { MockServerCliArgv } from './types';

export const run = async (
  { settings, components }: MockServerConfig,
  { baseUrl, staticPath, ...options }: MockServerCliArgv,
  previous?: ReturnType<typeof listen>
) => {
  const host = options.host ?? settings.host ?? DEFAULT.HOST;
  const port = options.port ?? settings.port;

  const engine = createMockServer({
    components,
    settings: {
      ...settings,
      ...(baseUrl && { baseUrl }),
      host,
      port,
      ...(staticPath && { staticPath })
    }
  });

  await previous?.destroy();

  const server = listen(engine, {
    host,
    port: port ?? (await getPort({ port: 0, portRange: [DEFAULT.PORT, 9000], host }))
  });
  await once(server, 'listening');
  return server;
};
