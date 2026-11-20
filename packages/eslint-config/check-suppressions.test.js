import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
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
  const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })

  it('件数が増えていなければ成功する', () => {
    const result = run(fixture('base-suppressions.json'), fixture('base-suppressions.json'))
    assert.equal(result.status, 0)
  })

  it('件数が増えていれば、増えたファイルとルールを出して失敗する', () => {
    const grown = fixture('grown-suppressions.json')
    const result = run(fixture('base-suppressions.json'), grown)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /src\/a\.ts quri\/no-multiline-comment grew from 2 to 3/)
  })

  it('比べる 2 つのファイルが渡されなければ失敗する', () => {
    assert.equal(run(fixture('base-suppressions.json')).status, 2)
  })
})
