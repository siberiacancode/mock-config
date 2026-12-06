import path from 'node:path';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: [
    {
      dts: { generator: 'tsrs' },
      clean: true,
      entry: ['bin/bin.ts'],
      outDir: 'dist/bin',
      format: 'es',
      sourcemap: true,
      target: 'esnext'
    },
    {
      dts: { generator: 'tsrs' },
      clean: true,
      entry: ['src/index.ts'],
      fixedExtension: true,
      format: 'es',
      outDir: 'dist/esm',
      platform: 'neutral',
      sourcemap: true,
      minify: true,
      target: 'esnext'
    },
    {
      dts: { generator: 'tsrs' },
      clean: true,
      entry: ['src/index.ts'],
      fixedExtension: true,
      format: 'cjs',
      outDir: 'dist/cjs',
      outputOptions: {
        exports: 'named'
      },
      platform: 'neutral',
      sourcemap: true,
      target: 'esnext'
    }
  ],
  test: {
    globals: true,
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
    mockReset: true,
    coverage: {
      enabled: true,
      provider: 'v8',
      reporter: ['text']
    }
  },
  resolve: {
    alias: {
      '@/shared': path.resolve(import.meta.dirname, '../shared'),
      '@': path.resolve(import.meta.dirname, './src')
    }
  }
});
