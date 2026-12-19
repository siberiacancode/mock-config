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
      '**/dist/**'
    ],
    options: {
      typeAware: true,
      typeCheck: true
    }
  }
});
