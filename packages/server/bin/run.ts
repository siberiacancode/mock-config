#!/usr/bin/env node

import { getPort } from 'get-port-please';

import { startMockServer } from '@/server';
import { DEFAULT } from '@/utils/constants';

import type { MockServerCliArgv, MockServerConfig } from '../src';

export const run = async (
  mockServerConfig: MockServerConfig,
  { baseUrl, staticPath, ...options }: MockServerCliArgv
) => {
  try {
    const [option, ...mockServerComponents] = mockServerConfig;
    const mockServerSettings = !('configs' in option) ? option : undefined;

    const host = options.host ?? mockServerSettings?.host ?? DEFAULT.HOST;
    const port = options.port ?? mockServerSettings?.port;

    const mergedMockServerConfig = [
      {
        ...mockServerSettings,
        ...(baseUrl && { baseUrl }),
        host,
        ...(port && { port }),
        ...(!port && { port: await getPort({ port, portRange: [7777, 9000], host }) }),
        ...(staticPath && { staticPath })
      },
      ...(mockServerSettings ? mockServerComponents : mockServerConfig)
    ] as MockServerConfig;

    return startMockServer(mergedMockServerConfig);
  } catch (error: any) {
    console.error(error.message);
  }
};
