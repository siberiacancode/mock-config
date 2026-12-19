import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import { serverOptionsSchema } from '@/utils/validate';

import type { MockServerCliArgv } from './types';

import { build } from './build';
import { init } from './init';

const serverOptions = {
  baseUrl: {
    alias: 'b',
    description: 'Set base url for mock server',
    type: 'string'
  },
  port: {
    alias: 'p',
    description: 'Set port for server',
    type: 'string',
    coerce: (value: unknown) => (typeof value === 'string' && value.trim() ? Number(value) : NaN),
    requiresArg: true
  },
  staticPath: {
    alias: 's',
    description: 'Set static path for mock server',
    type: 'string'
  }
} as const;

export const cli = (version: string) => {
  const processArgv = hideBin(process.argv);

  const parser = yargs(processArgv)
    .options(serverOptions)
    .check((argv) => {
      const result = serverOptionsSchema.safeParse(argv);
      if (result.success) return true;

      const issue = result.error.issues[0];
      return `Invalid --${String(issue.path[0])}: ${issue.message}`;
    });

  if (processArgv.includes('init')) return init(parser.parseSync() as MockServerCliArgv);

  const argv = parser
    .usage('mcs [options]')
    .epilogue('More info: https://github.com/siberiacancode/mock-config-server#readme')
    .options({
      host: {
        description: 'Set host for server',
        type: 'string'
      },
      config: {
        alias: 'c',
        description: 'Set path to config file',
        type: 'string'
      },
      watch: {
        alias: 'w',
        description: 'Enables server restart after config file changes',
        type: 'boolean'
      }
    })
    .version(version)
    .alias('version', 'v')
    .help()
    .alias('help', 'h')
    .parseSync() as MockServerCliArgv;

  build(argv);
};
