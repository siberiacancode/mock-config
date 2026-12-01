#!/usr/bin/env node

import { getPort } from 'get-port-please';

import { startMockServer } from '@/server';

import type { MockServerCliArgv, MockServerConfig } from '../src';

export const run = async (
  mockServerConfig: MockServerConfig,
  { baseUrl, staticPath, ...options }: MockServerCliArgv
) => {
  try {
    const [option, ...mockServerComponents] = mockServerConfig;
    const mockServerSettings = !('configs' in option) ? option : undefined;

    const host = '127.0.0.1';
    const port = mockServerSettings?.port || options.port;

    const mergedMockServerConfig = [
      {
        ...mockServerSettings,
        ...(baseUrl && { baseUrl }),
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
