#!/usr/bin/env node

import { getPort } from 'get-port-please';
import { once } from 'node:events';

import { startMockServer } from '@/server';
import { DEFAULT } from '@/utils/constants';

import type { MockServerCliArgv, MockServerConfig } from '../src';

export const run = async (
  { settings, components }: MockServerConfig,
  { baseUrl, staticPath, ...options }: MockServerCliArgv
) => {
  try {
    const host = options.host ?? settings.host ?? DEFAULT.HOST;
    const port = options.port ?? settings.port;

    const server = startMockServer({
      components,
      settings: {
        ...settings,
        ...(baseUrl && { baseUrl }),
        host,
        port: port ?? (await getPort({ port: 0, portRange: [DEFAULT.PORT, 9000], host })),
        ...(staticPath && { staticPath })
      }
    });

    await once(server, 'listening');
    return server;
  } catch (error: any) {
    if (!options.watch) throw error;
    console.error(error.message);
  }
};
