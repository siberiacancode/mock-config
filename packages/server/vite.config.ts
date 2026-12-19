import { vitest } from '@siberiacancode/vitest';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: [
    {
      dts: { generator: 'tsrs' },
      entry: ['index.ts', 'src/index.ts', 'bin/bin.ts'],
      format: 'esm',
      fixedExtension: false,
      unbundle: true,
      outDir: 'dist',
      sourcemap: false,
      target: 'node22.12',
      copy: [
        { from: 'bin/templates/ts', to: 'dist/bin', flatten: false },
        { from: 'bin/templates/js', to: 'dist/bin', flatten: false }
      ]
    }
  ],
  test: {
    ...vitest,
    coverage: {
      enabled: true,
      provider: 'v8',
      reporter: ['text']
    },
    environment: 'node',
    typecheck: {
      checker: 'tsrs',
      ignoreSourceErrors: true
    }
  },
  resolve: {
    tsconfigPaths: true
  }
});
