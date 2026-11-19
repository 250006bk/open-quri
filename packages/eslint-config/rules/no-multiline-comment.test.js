import { describe, it } from 'node:test'
import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import rule from './no-multiline-comment.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const error = { messageId: 'multiline' }

ruleTester.run('no-multiline-comment', rule, {
  valid: [
    { name: '1 行の // コメントは通る', code: '// 説明\nconst a = 1' },
    { name: '1 行のブロックコメントは通る', code: '/** 説明 */\nconst a = 1' },
    { name: 'コード行の末尾のコメントは通る', code: 'const a = 1 // 説明' },
    {
      name: '隣り合う行の末尾のコメントは別の塊として数える',
      code: 'const a = 1 // 説明\nconst b = 2 // 説明',
    },
    {
      name: '空行を挟んだ // コメントは別の塊として数える',
      code: '// 説明\n\n// 説明\nconst a = 1',
    },
    {
      name: 'コードを挟んだ // コメントは別の塊として数える',
      code: '// 説明\nconst a = 1\n// 説明\nconst b = 2',
    },
    { name: 'JSX の 1 行コメントは通る', code: 'const a = <div>{/* 説明 */}</div>' },
    {
      name: 'eslint-disable の直前の 1 行コメントは通る',
      code: '// 説明\n// eslint-disable-next-line no-console -- 理由\nconsole.log(1)',
    },
    {
      name: '複数行の eslint-disable は対象外',
      code: '/* eslint-disable\n  no-console\n*/\nconsole.log(1)',
    },
    {
      name: '@ts-expect-error は対象外',
      code: '// 説明\n// @ts-expect-error 理由\nconst a: number = "x"',
    },
    {
      name: '@ts-ignore は対象外',
      code: '// 説明\n// @ts-ignore 理由\nconst a: number = "x"',
    },
    {
      name: 'prettier-ignore は対象外',
      code: '// 説明\n// prettier-ignore\nconst a = [1,2]',
    },
    {
      name: '/// <reference> は対象外',
      code: '/// <reference types="vite/client" />\n/// <reference types="vitest/config" />\nconst a = 1',
    },
  ],
  invalid: [
    {
      name: '連続する 2 行の // コメントは落ちる',
      code: '// 説明\n// 続き\nconst a = 1',
      errors: [{ ...error, line: 1, endLine: 2 }],
    },
    {
      name: 'インデントされた連続する // コメントは落ちる',
      code: 'function f() {\n  // 説明\n  // 続き\n  return 1\n}',
      errors: [{ ...error, line: 2, endLine: 3 }],
    },
    {
      name: '2 行以上の JSDoc は落ちる',
      code: '/**\n * 説明\n */\nconst a = 1',
      errors: [{ ...error, line: 1, endLine: 3 }],
    },
    {
      name: '2 行以上のブロックコメントは落ちる',
      code: '/* 説明\n   続き */\nconst a = 1',
      errors: [{ ...error, line: 1, endLine: 2 }],
    },
    {
      name: '2 行以上の JSX コメントは落ちる',
      code: 'const a = (\n  <div>\n    {/* 説明\n      続き */}\n  </div>\n)',
      errors: [{ ...error, line: 3, endLine: 4 }],
    },
    {
      name: 'コード行の末尾のコメントに続く // コメントは 1 塊として数える',
      code: 'const a = 1 // 説明\n// 続き\nconst b = 2',
      errors: [{ ...error, line: 1, endLine: 2 }],
    },
    {
      name: '塊ごとに 1 件ずつ落ちる',
      code: '// 説明\n// 続き\nconst a = 1\n// 説明\n// 続き\nconst b = 2',
      errors: [
        { ...error, line: 1, endLine: 2 },
        { ...error, line: 4, endLine: 5 },
      ],
    },
  ],
})
