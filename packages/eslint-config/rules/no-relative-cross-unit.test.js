import { describe, it } from 'node:test'
import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import rule from './no-relative-cross-unit.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parser: tseslint.parser } })

const error = { messageId: 'crossUnit' }
const options = [{ root: '/repo/src', nested: ['features', 'shells'] }]
const at = (filename, code) => ({ code, filename, options })

ruleTester.run('no-relative-cross-unit', rule, {
  valid: [
    {
      name: '同じ層の中の相対パスは通る',
      ...at('/repo/src/lib/a.ts', "import { b } from './b'"),
    },
    {
      name: '同じ機能の中なら、上の階層へ戻ってもよい',
      ...at('/repo/src/features/chat/components/a.tsx', "import { b } from '../hooks/b'"),
    },
    {
      name: '@/ で書けば、この規則は見ない（層の制約は no-restricted-imports が見る）',
      ...at('/repo/src/lib/a.ts', "import { Sidebar } from '@/features/navigation'"),
    },
    {
      name: 'パッケージは見ない',
      ...at('/repo/src/lib/a.ts', "import { useState } from 'react'"),
    },
    {
      name: 'src の直下のエントリポイントは、各層を相対パスで読んでよい',
      ...at('/repo/src/main.tsx', "import { startApp } from './app/startApp'"),
    },
  ],
  invalid: [
    {
      name: '別の層を相対パスで読むと止める',
      ...at('/repo/src/lib/a.ts', "export { Sidebar } from '../features/navigation'"),
      errors: [error],
    },
    {
      name: '別の機能を相対パスで読むと止める（文字列に features が出なくても）',
      ...at('/repo/src/features/chat/components/a.tsx', "import { Sidebar } from '../../navigation'"),
      errors: [error],
    },
    {
      name: '別のシェルを相対パスで読むと止める',
      ...at('/repo/src/shells/desktop/a.tsx', "import WebShell from '../web/WebShell'"),
      errors: [error],
    },
    {
      name: '動的な import も止める',
      ...at('/repo/src/lib/a.ts', "const m = import('../pages/HomePage')"),
      errors: [error],
    },
  ],
})
