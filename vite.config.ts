import { oxfmt } from '@siberiacancode/oxfmt';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  check: {
    fmt: false,
    lint: false
  },
  fmt: {
    ...oxfmt,
    ignorePatterns: ['**/dist', '**/node_modules', '**/cache', '**/pnpm-lock.yaml']
  },
  lint: {
    ignorePatterns: [
      'packages/server/examples/**',
      'packages/server/bin/templates/**',
      'packages/server/test/fixtures/engine.ts',
      '**/dist/**'
    ],
    options: {
      typeAware: true,
      typeCheck: true
    }
  }
});
