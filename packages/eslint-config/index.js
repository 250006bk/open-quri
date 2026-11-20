import eslintComments from '@eslint-community/eslint-plugin-eslint-comments'
import tseslint from 'typescript-eslint'
import noMultilineComment from './rules/no-multiline-comment.js'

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
    quri: { rules: { 'no-multiline-comment': noMultilineComment } },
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
