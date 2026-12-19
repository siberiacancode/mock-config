import type { Arguments } from 'yargs';

import type { BaseUrl, Cors, DatabaseConfig, Port, StaticPath } from '@/shared/types';

export interface PlaygroundServerConfig extends DatabaseConfig {
  baseUrl?: BaseUrl;
  cors?: Cors;
  port?: Port;
  staticPath?: StaticPath;
}

export type PlaygroundServerArgv = Arguments<{
  data: string;
  baseUrl?: string;
  port?: number;
  staticPath?: string;
}>;
