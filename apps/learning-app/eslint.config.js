import js from '@eslint/js'
import globals from 'globals'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import { comments, react, structure, testing } from '@quri/eslint-config'

// no-restricted-imports は後のブロックが前のブロックを上書きするので、層ごとに禁じる型をすべて並べる
const FEATURE_BARREL = {
  group: ['@/features/*/*/**'],
  message: 'Import from the feature barrel (@/features/xxx) instead of internal files.',
}
const COMPOSED_BY_APP = {
  group: ['@/app/*', '@/app/**', '@/pages/*', '@/pages/**', '@/shells/*', '@/shells/**'],
  message:
    'Only src/app composes routes, pages and shells. Pass what you need in as props, or move the code into src/app.',
}
const PAGES_AND_APP = {
  group: ['@/app/*', '@/app/**', '@/pages/*', '@/pages/**'],
  message: 'Only src/app composes routes and pages. Shells receive pages through the route outlet.',
}
const SHELLS_AND_APP = {
  group: ['@/app/*', '@/app/**', '@/shells/*', '@/shells/**'],
  message: 'Pages render content only. The shell that frames them is chosen in src/app.',
}
const DEV_ONLY = {
  group: ['@/mocks/*', '@/mocks/**', '@/test/*', '@/test/**'],
  message: 'Mocks and test helpers are for tests, stories and the dev server started from src/app only.',
}
const FEATURES = {
  group: ['@/features/*', '@/features/**'],
  message:
    'This layer is shared by every feature and shell, so it must not depend on a feature. Move the code into the feature that owns it.',
}
const OTHER_FEATURES = {
  group: ['@/features/*', '@/features/**'],
  message:
    'Features do not depend on each other. Compose them in pages or shells, or pass what you need in as props or slots.',
}
const SCREENS = {
  group: ['@/components/screen/*'],
  message:
    'Feature code must not depend on route-level screens. Screens may compose feature components, not the reverse.',
}
const UPPER_LAYERS = {
  group: ['@/components/*', '@/components/**'],
  message: 'lib, stores and i18n are the bottom layer. They must not depend on components.',
}
const PRESENTATIONAL = [
  {
    group: ['react-router-dom'],
    message: 'Keep src/components presentational. Router access belongs in src/pages or src/app.',
  },
  {
    group: ['@/lib/api-context', '@tanstack/react-query'],
    message: 'Keep src/components presentational. Data fetching belongs outside shared components.',
  },
  {
    // localeStore は theme と同じ表示の設定として、画面から直接読んでよい（story_static-text-i18n.md §事前合意 7）
    group: ['@/stores/!(localeStore)', '@/features/*/stores/*'],
    message:
      'Keep src/components presentational. Store access belongs in pages, app, or feature logic.',
  },
]
const restrict = (...patterns) => ['error', { patterns: patterns.flat() }]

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
      reactRefresh.configs.vite,
      prettierConfig,
    ],
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'prettier/prettier': 'error',
      // Allow variant exports in UI components (shadcn/ui pattern)
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      // Enforce feature module boundaries: import from barrel (@/features/xxx), not internals
      'no-restricted-imports': restrict(FEATURE_BARREL),
    },
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  comments,
  react,
  testing,
  structure,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // 層や機能をまたぐ import を @/ で書かせ、下の依存の向きの規則を相対パスですり抜けられないようにする
      'quri/no-relative-cross-unit': ['error', { root: 'src', nested: ['features', 'shells'] }],
    },
  },
  // 依存の向き: app → shells・pages → features → components → lib・stores・i18n
  {
    files: ['src/pages/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(FEATURE_BARREL, SHELLS_AND_APP, DEV_ONLY) },
  },
  {
    files: ['src/shells/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(FEATURE_BARREL, PAGES_AND_APP, DEV_ONLY) },
  },
  {
    files: ['src/shells/*/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(FEATURE_BARREL, PAGES_AND_APP, DEV_ONLY, PRESENTATIONAL),
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(COMPOSED_BY_APP, DEV_ONLY, SCREENS, OTHER_FEATURES),
    },
  },
  {
    files: ['src/components/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict(FEATURE_BARREL, COMPOSED_BY_APP, DEV_ONLY) },
  },
  {
    // 画面と、複数の画面で使う見た目だけの部品（教材・講義の予定）
    files: [
      'src/components/screen/**/*.{ts,tsx}',
      'src/components/material/**/*.{ts,tsx}',
      'src/components/schedule/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': restrict(FEATURE_BARREL, COMPOSED_BY_APP, DEV_ONLY, PRESENTATIONAL),
    },
  },
  {
    // 最小の部品と、どのシェルでも使う枠は、Quri の業務を知らない
    files: ['src/components/layout/**/*.{ts,tsx}', 'src/components/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(COMPOSED_BY_APP, DEV_ONLY, FEATURES, PRESENTATIONAL),
    },
  },
  {
    // 教材の種類ごとの機能が使う、本文の横の欄の見た目（機能を読まない）
    files: ['src/components/artifact/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(COMPOSED_BY_APP, DEV_ONLY, FEATURES, PRESENTATIONAL),
    },
  },
  {
    files: ['src/lib/**/*.{ts,tsx}', 'src/stores/**/*.{ts,tsx}', 'src/i18n/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(COMPOSED_BY_APP, DEV_ONLY, FEATURES, UPPER_LAYERS),
    },
  },
  // stories は部品を配置の中で見せるために、シェルの配置やモックを組み合わせてよい
  {
    files: ['**/*.stories.tsx'],
    rules: { 'no-restricted-imports': restrict(FEATURE_BARREL) },
  },
  // Test files: allow @/features/xxx/yyy/zzz for vi.mock() paths
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
])
