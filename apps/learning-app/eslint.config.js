import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments'
import noMultilineComment from './eslint-rules/no-multiline-comment.js'

export default defineConfig([
  globalIgnores([
    'dist',
    'src/components/ai-elements/**',
    // Storybook の static build artifact
    'storybook-static/**',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      prettierConfig,
    ],
    plugins: {
      prettier: prettierPlugin,
      '@eslint-community/eslint-comments': eslintComments,
      local: { rules: { 'no-multiline-comment': noMultilineComment } },
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      'prettier/prettier': 'error',
      'no-warning-comments': [
        'error',
        { terms: ['todo', 'fixme', 'hack', 'xxx'], location: 'anywhere' },
      ],
      '@eslint-community/eslint-comments/require-description': 'error',
      'local/no-multiline-comment': 'error',
      // Allow variant exports in UI components (shadcn/ui pattern)
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      // Enforce feature module boundaries: import from barrel (@/features/xxx), not internals
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*/*/**'],
              message:
                'Import from the feature barrel (@/features/xxx) instead of internal files.',
            },
          ],
        },
      ],
    },
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  // Shared components must stay presentational
  {
    files: [
      'src/components/layout/**/*.{ts,tsx}',
      'src/components/screen/**/*.{ts,tsx}',
      'src/components/ui/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react-router-dom'],
              message:
                'Keep src/components presentational. Router access belongs in src/pages or src/app.',
            },
            {
              group: ['@/lib/api-context', '@tanstack/react-query'],
              message:
                'Keep src/components presentational. Data fetching belongs outside shared components.',
            },
            {
              // localeStore は theme と同じ display preference として例外扱い。
              // 内部 state を保持したまま locale 切替で再 render するため、
              // 受験中の Quiz / Chat / 日付表示する screen が直接購読する。
              // (story_static-text-i18n.md §事前合意 7)
              group: ['@/stores/!(localeStore)', '@/features/*/stores/*'],
              message:
                'Keep src/components presentational. Store access belongs in pages, app, or feature logic.',
            },
          ],
        },
      ],
    },
  },
  // Features must not depend on route-level screens
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/components/screen/*'],
              message:
                'Feature code must not depend on route-level screens. Screens may compose feature components, not the reverse.',
            },
          ],
        },
      ],
    },
  },
  // Test files: allow @/features/xxx/yyy/zzz for vi.mock() paths
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
])
