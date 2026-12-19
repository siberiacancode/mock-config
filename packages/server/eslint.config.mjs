import { eslint } from '@siberiacancode/eslint';
import { builtinModules } from 'node:module';

export default eslint(
  {
    typescript: true
  },
  {
    name: 'mock-config-server/md',
    // ✅ important: markdown code blocks are linted as virtual files inside the md path
    files: ['**/*.md', '**/*.md/**'],
    rules: {
      'style/max-len': 'off',
      // ✅ important: readme snippets show config shape, not node import boilerplate
      'node/prefer-global/buffer': 'off'
    }
  },
  {
    name: 'mock-config-server/typescript',
    rules: {
      'node/prefer-global/process': 'off',
      'ts/no-namespace': 'off',
      'ts/no-empty-object-type': 'off'
    }
  },
  {
    name: 'mock-config-server/engine',
    files: ['src/index.ts', 'src/{core,utils,server/createMockServer}/**/*.ts'],
    ignores: ['**/*.test.ts', '**/*.test-d.ts', 'src/utils/helpers/tests/**'],
    rules: {
      'ts/no-restricted-imports': [
        'error',
        {
          paths: [...builtinModules, 'express', 'ws', 'yargs', 'mock-config-server'],
          patterns: [
            { regex: '(^|/)\\.\\./server$', message: 'Import the engine directly.' },
            {
              group: [
                'node:*',
                'express/*',
                'ws/*',
                'yargs/*',
                '@/server',
                '**/server/index',
                '**/nodeAdapter',
                '**/startMockServer',
                '**/bin',
                '**/helpers/tests'
              ],
              message: 'Keep platform dependencies in the adapter or CLI.'
            }
          ]
        }
      ],
      'no-restricted-syntax': [
        'error',
        'TSEnumDeclaration[const=true]',
        'TSExportAssignment',
        {
          selector: 'TSQualifiedName[left.name="NodeJS"], TSTypeReference[typeName.name="Buffer"]',
          message: 'Use platform-independent types in the mock engine.'
        },
        {
          selector: 'ImportExpression[source.value=/^node:/], TSImportType[source.value=/^node:/]',
          message: 'Keep Node.js imports in the adapter or CLI.'
        }
      ],
      'node/prefer-global/buffer': 'off',
      'no-restricted-globals': [
        'error',
        {
          checkGlobalObject: true,
          globals: [
            'Buffer',
            'process',
            'global',
            'self',
            'require',
            'module',
            'exports',
            '__dirname',
            '__filename',
            'setImmediate',
            'clearImmediate'
          ]
        }
      ]
    }
  },
  {
    name: 'mock-config-server/rewrites',
    rules: {
      'no-console': ['warn', { allow: ['info', 'dir', 'warn', 'error'] }]
    }
  }
);
