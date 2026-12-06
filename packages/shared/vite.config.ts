import { defineConfig } from 'vite-plus';

export default defineConfig({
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
    tsconfigPaths: true
  }
});
