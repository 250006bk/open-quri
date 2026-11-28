import { describe, it } from 'node:test'
import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import rule from './no-catch-all-folder.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parser: tseslint.parser } })

const error = { messageId: 'catchAll' }
const code = 'export const a = 1'

ruleTester.run('no-catch-all-folder', rule, {
  valid: [
    { name: '中身を表す名前のフォルダは通る', code, filename: '/repo/src/features/navigation/index.ts' },
    { name: 'ファイル名は見ない', code, filename: '/repo/src/lib/shared.ts' },
    {
      name: '許したフォルダの中は通る',
      code,
      filename: '/repo/src/components/screen/_shared/card.tsx',
      options: [{ allow: ['src/components/screen/_shared'] }],
    },
  ],
  invalid: [
    { name: 'shared フォルダは止める', code, filename: '/repo/src/shells/shared/useX.ts', errors: [error] },
    { name: '_shared フォルダも止める', code, filename: '/repo/src/stories/_shared/a.tsx', errors: [error] },
    { name: 'common・misc・helpers も止める', code, filename: '/repo/src/lib/common/a.ts', errors: [error] },
    { name: '深い階層でも止める', code, filename: '/repo/src/features/chat/helpers/a.ts', errors: [error] },
    {
      name: '許したフォルダと同じ名前でも、別の場所なら止める',
      code,
      filename: '/repo/src/features/chat/_shared/a.ts',
      options: [{ allow: ['src/components/screen/_shared'] }],
      errors: [error],
    },
  ],
})
