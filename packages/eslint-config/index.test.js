import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { Linter } from 'eslint'
import { comments } from './index.js'

const lint = (code) =>
  new Linter().verify(code, [comments], 'example.ts').map((message) => message.ruleId)

describe('comments', () => {
  it('2 行のコメントを落とす', () => {
    assert.deepEqual(lint('// 説明\n// 続き\nexport const a = 1'), ['quri/no-multiline-comment'])
  })

  it('TODO・FIXME・HACK・XXX を含むコメントを落とす', () => {
    for (const term of ['TODO', 'FIXME', 'HACK', 'XXX']) {
      assert.deepEqual(lint(`export const a = 1 // 説明 ${term}`), ['no-warning-comments'])
    }
  })

  it('理由のない eslint-disable を落とす', () => {
    assert.deepEqual(
      lint('// eslint-disable-next-line no-warning-comments\nexport const a = 1 // TODO'),
      ['@eslint-community/eslint-comments/require-description']
    )
  })

  it('使われていない eslint-disable を落とす', () => {
    assert.deepEqual(
      lint('// eslint-disable-next-line no-warning-comments -- 理由\nexport const a = 1'),
      [null]
    )
  })

  it('TypeScript の構文を読める', () => {
    assert.deepEqual(lint('export const a: number = 1 as const'), [])
  })
})
