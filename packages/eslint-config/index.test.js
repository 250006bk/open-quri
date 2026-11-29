import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { Linter } from 'eslint'
import { comments, react, structure, testing } from './index.js'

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

describe('testing', () => {
  const lintTest = (code, filename = 'example.test.tsx') =>
    new Linter().verify(code, [comments, testing], filename).map((message) => message.ruleId)

  it('jsdom のテストで toHaveClass を落とす', () => {
    assert.deepEqual(lintTest("expect(element).toHaveClass('sm:grid-cols-2')"), [
      'no-restricted-properties',
    ])
  })

  it('テスト以外のファイルの toHaveClass は対象にしない', () => {
    assert.deepEqual(lintTest("expect(element).toHaveClass('a')", 'example.stories.tsx'), [])
  })

  it('クラス名に依らない matcher を通す', () => {
    assert.deepEqual(lintTest("expect(element).toHaveAttribute('aria-disabled', 'true')"), [])
  })
})

describe('react', () => {
  const lintReact = (code) =>
    new Linter()
      .verify(code, [react], 'example.tsx')
      .map(({ ruleId, severity }) => ({ ruleId, severity }))

  it('props から計算できる値を effect で state に写すと error にする', () => {
    const messages = lintReact(
      [
        "import { useEffect, useState } from 'react'",
        'export function Name({ first }: { first: string }) {',
        "  const [name, setName] = useState('')",
        '  useEffect(() => {',
        '    setName(first)',
        '  }, [first])',
        '  return <p>{name}</p>',
        '}',
      ].join('\n')
    )
    const ruleId = 'react-you-might-not-need-an-effect/no-derived-state'
    assert.deepEqual(
      messages.filter((message) => message.ruleId === ruleId),
      [{ ruleId, severity: 2 }]
    )
  })

  it('条件の中で呼ぶ hook を落とす', () => {
    assert.deepEqual(
      lintReact(
        [
          "import { useState } from 'react'",
          'export function Counter({ enabled }: { enabled: boolean }) {',
          '  if (enabled) {',
          '    useState(0)',
          '  }',
          '  return null',
          '}',
        ].join('\n')
      ),
      [{ ruleId: 'react-hooks/rules-of-hooks', severity: 2 }]
    )
  })

  it('effect を使わない TSX のコンポーネントを通す', () => {
    assert.deepEqual(
      lintReact('export function Name({ first }: { first: string }) {\n  return <p>{first}</p>\n}'),
      []
    )
  })
})

describe('structure', () => {
  it('中身を言わない名前のフォルダに置いたファイルを止める', () => {
    const ruleIds = new Linter()
      .verify('export const a = 1', [comments, structure], 'src/shared/example.ts')
      .map((message) => message.ruleId)
    assert.deepEqual(ruleIds, ['quri/no-catch-all-folder'])
  })
})
