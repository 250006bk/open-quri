import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findIncreases } from './check-suppressions.js'

const suppressions = (count) => ({ 'src/a.ts': { 'quri/no-multiline-comment': { count } } })

describe('findIncreases', () => {
  it('件数が同じなら何も返さない', () => {
    assert.deepEqual(findIncreases(suppressions(2), suppressions(2)), [])
  })

  it('件数が減っていれば何も返さない', () => {
    assert.deepEqual(findIncreases(suppressions(2), suppressions(1)), [])
  })

  it('ファイルの記録が消えていれば何も返さない', () => {
    assert.deepEqual(findIncreases(suppressions(2), {}), [])
  })

  it('件数が増えたファイルとルールを返す', () => {
    assert.deepEqual(findIncreases(suppressions(2), suppressions(3)), [
      { file: 'src/a.ts', rule: 'quri/no-multiline-comment', base: 2, head: 3 },
    ])
  })

  it('base にないルールの記録は 0 件からの増加として返す', () => {
    const head = {
      'src/a.ts': {
        'quri/no-multiline-comment': { count: 2 },
        'no-warning-comments': { count: 1 },
      },
    }
    assert.deepEqual(findIncreases(suppressions(2), head), [
      { file: 'src/a.ts', rule: 'no-warning-comments', base: 0, head: 1 },
    ])
  })

  it('base にないファイルの記録は 0 件からの増加として返す', () => {
    const head = { ...suppressions(2), 'src/b.ts': { 'no-warning-comments': { count: 1 } } }
    assert.deepEqual(findIncreases(suppressions(2), head), [
      { file: 'src/b.ts', rule: 'no-warning-comments', base: 0, head: 1 },
    ])
  })
})
