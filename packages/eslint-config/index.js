import eslintComments from '@eslint-community/eslint-plugin-eslint-comments'
import reactHooks from 'eslint-plugin-react-hooks'
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect'
import tseslint from 'typescript-eslint'
import noCatchAllFolder from './rules/no-catch-all-folder.js'
import noMultilineComment from './rules/no-multiline-comment.js'
import noRelativeCrossUnit from './rules/no-relative-cross-unit.js'

// 自前の規則は 1 つのプラグインにまとめる（同じ名前のプラグインを別の中身で 2 度は登録できない）
const quri = {
  rules: {
    'no-catch-all-folder': noCatchAllFolder,
    'no-multiline-comment': noMultilineComment,
    'no-relative-cross-unit': noRelativeCrossUnit,
  },
}

export const comments = {
  name: '@quri/eslint-config/comments',
  files: ['**/*.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
  },
  linterOptions: {
    reportUnusedDisableDirectives: 'error',
  },
  plugins: {
    '@eslint-community/eslint-comments': eslintComments,
    quri,
  },
  rules: {
    'no-warning-comments': [
      'error',
      { terms: ['todo', 'fixme', 'hack', 'xxx'], location: 'anywhere' },
    ],
    '@eslint-community/eslint-comments/require-description': 'error',
    'quri/no-multiline-comment': 'error',
  },
}

// jsdom は CSS を当てないので、クラス名を確かめても見た目は確かめられない
export const testing = {
  name: '@quri/eslint-config/testing',
  files: ['**/*.test.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
  },
  rules: {
    'no-restricted-properties': [
      'error',
      {
        property: 'toHaveClass',
        message:
          'jsdom does not apply CSS, so a class name proves nothing about appearance. Assert behavior visible to the user, or check computed styles in a Storybook play function.',
      },
    ],
  },
}

// 推奨設定は warn で、warn は lint を落とさず抑制ファイルにも記録されない
const asErrors = (rules) => Object.fromEntries(Object.keys(rules).map((rule) => [rule, 'error']))

export const react = {
  name: '@quri/eslint-config/react',
  files: ['**/*.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  plugins: {
    'react-hooks': reactHooks,
    'react-you-might-not-need-an-effect': reactYouMightNotNeedAnEffect,
  },
  rules: {
    ...reactHooks.configs.flat.recommended.rules,
    ...asErrors(reactYouMightNotNeedAnEffect.configs.recommended.rules),
  },
}

export const structure = {
  name: '@quri/eslint-config/structure',
  files: ['**/*.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
  },
  plugins: { quri },
  rules: {
    'quri/no-catch-all-folder': 'error',
  },
}
