#!/usr/bin/env node

import { getPort } from 'get-port-please';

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

    return startMockServer({
      components,
      settings: {
        ...settings,
        ...(baseUrl && { baseUrl }),
        host,
        port: port ?? (await getPort({ port: 0, portRange: [DEFAULT.PORT, 9000], host })),
        ...(staticPath && { staticPath })
      }
    });
  } catch (error: any) {
    console.error(error.message);
  }
};
