import { defineConfig } from 'tsdown';

export default defineConfig([
  {
    entry: ['index.ts', 'bin/bin.ts'],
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
]);
