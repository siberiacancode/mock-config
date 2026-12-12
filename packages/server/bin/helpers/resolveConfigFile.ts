import type { MockServerConfig } from '@/utils/types';

import { isPlainObject } from '@/utils/helpers';

import { resolveExportsFromSourceCode } from './resolveExportsFromSourceCode';

export const resolveConfigFile = async (
  configSourceCode: string,
  configDir: string
): Promise<MockServerConfig> => {
  if (!configSourceCode) {
    throw new Error('Cannot handle source code of mock-server.config.(ts|js)');
  }

  const mockServerConfigExports = await resolveExportsFromSourceCode(configSourceCode, configDir);

  const mockServerConfig: MockServerConfig = mockServerConfigExports.default;

  if (!mockServerConfig) {
    throw new Error('Cannot handle exports of mock-server.config.(ts|js)');
  }

  if (!isPlainObject(mockServerConfig.settings) || !Array.isArray(mockServerConfig.components)) {
    throw new TypeError('Expected a default export created with mock()');
  }
  return mockServerConfig;
};
