import type { BuildOptions, OutputFile, Plugin } from 'esbuild';

import { context, build as esBuild } from 'esbuild';
import path from 'node:path';

import type { MockServerCliArgv } from '@/utils/types';

import { isMockValidationError } from '@/utils/validate';

import { resolveConfigFile, resolveConfigFilePath } from './helpers';
import { run } from './run';

export const build = async (argv: MockServerCliArgv) => {
  const configFilePath = resolveConfigFilePath(argv.config);
  if (!configFilePath) {
    throw new Error('Cannot find config file mock-server.config.(ts|mts|cts|js|mjs|cjs)');
  }

  const buildOptions = {
    entryPoints: [configFilePath],
    bundle: true,
    outfile: `${configFilePath}.mjs`,
    sourcemap: 'external',
    sourcesContent: false,
    platform: 'node',
    target: 'esnext',
    minifySyntax: true,
    minify: true,
    write: false,
    metafile: false,
    logLevel: 'warning',
    format: 'esm',
    banner: {
      js: 'import { createRequire as __mcsCreateRequire } from "node:module"; const require = __mcsCreateRequire(import.meta.url);'
    },
    plugins: [] as Plugin[]
  } satisfies BuildOptions;

  let instance: Awaited<ReturnType<typeof run>> | undefined;

  const start = async (files: OutputFile[]) => {
    const source = files.find((file) => file.path.endsWith('.mjs'))!;
    try {
      const config = await resolveConfigFile(source.text, path.dirname(source.path));
      instance = await run(config, argv, instance);
      return instance;
    } catch (error) {
      if (isMockValidationError(error)) {
        const { formatConfigError } = await import('./formatConfigError');
        const map = files.find((file) => file.path.endsWith('.map'))!;
        console.error(formatConfigError(error, map));
        if (!argv.watch) process.exitCode = 1;
      } else if (argv.watch) {
        console.error(error instanceof Error ? error.message : error);
      } else {
        throw error;
      }
    }
  };

  if (argv.watch) {
    buildOptions.plugins.push({
      name: 'watch',
      setup: (build) => {
        build.onEnd(async (result) => {
          if (!result.errors.length) await start(result.outputFiles!);
        });
      }
    });

    const ctx = await context(buildOptions);
    await ctx.watch();
    return;
  }

  const { outputFiles } = await esBuild(buildOptions);
  return start(outputFiles);
};
