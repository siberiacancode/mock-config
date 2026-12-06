import { vitest } from '@siberiacancode/vitest';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  test: {
    ...vitest,
    environment: 'node'
  },
  resolve: {
    tsconfigPaths: true
  }
});
