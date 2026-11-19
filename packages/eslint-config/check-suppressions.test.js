import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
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

describe('check-suppressions.js', () => {
  const script = fileURLToPath(new URL('./check-suppressions.js', import.meta.url))
  const run = (baseRef) => spawnSync(process.execPath, [script, baseRef], { encoding: 'utf8' })

  it('base のコミットと比べて増えていなければ成功する', () => {
    assert.equal(run('HEAD').status, 0)
  })

  it('存在しない base を渡すと失敗する', () => {
    assert.notEqual(run('refs/heads/does-not-exist').status, 0)
  })

  it('base を git のオプションとして解釈しない', () => {
    const output = join(mkdtempSync(join(tmpdir(), 'check-suppressions-')), 'written')
    assert.notEqual(run(`--output=${output}`).status, 0)
    assert.equal(existsSync(output), false)
  })
})
