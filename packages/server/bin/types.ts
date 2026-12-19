import type { Arguments } from 'yargs';

import type { BaseUrl } from '@/utils/types';

export type MockServerCliArgv = Arguments<{
  baseUrl?: BaseUrl;
  host?: string;
  port?: number;
  staticPath?: `/${string}`;
  config?: string;
  watch?: boolean;
}>;
