import { defineConfig } from 'vite-plus';

import oxfmtConfig from './oxfmt.config.mts';

export default defineConfig({
  check: {
    fmt: false,
    lint: false
  },
  fmt: oxfmtConfig,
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
