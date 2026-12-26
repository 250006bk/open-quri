// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { updateSite } from './site.mjs'

const LIMIT = 1000

let root
let site
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'storybook-pages-'))
  site = catalog('site', 'main', 100)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

function catalog(dir, content, size = 100) {
  const target = path.join(root, dir)
  mkdirSync(target, { recursive: true })
  writeFileSync(path.join(target, 'index.html'), content.padEnd(size))
  return target
}

const read = (...parts) => readFileSync(path.join(site, ...parts), 'utf8').trim()
const update = (options) =>
  updateSite({ siteDir: site, openPullRequests: [], build: null, limitBytes: LIMIT, ...options })
const pullRequestBuild = (number, sha, dir) => ({ target: 'pull-request', number, sha, dir })

describe('PR のビルドが届いたとき', () => {
  it('PR 番号のフォルダに置き、main と他の PR はそのまま残す', () => {
    catalog('site/pr-1', 'one')

    const result = update({
      openPullRequests: [
        { number: 1, sha: 'a' },
        { number: 2, sha: 'b' },
      ],
      build: pullRequestBuild(2, 'b', catalog('build', 'two')),
    })

    expect(result).toEqual({ changed: true, outcome: 'published', previews: [1, 2], removed: [] })
    expect([read('index.html'), read('pr-1/index.html'), read('pr-2/index.html')]).toEqual([
      'main',
      'one',
      'two',
    ])
  })

  it('既にあるプレビューを丸ごと差し替え、前のビルドのファイルを残さない', () => {
    catalog('site/pr-1', 'old')
    writeFileSync(path.join(site, 'pr-1', 'old.js'), '')

    update({
      openPullRequests: [{ number: 1, sha: 'a' }],
      build: pullRequestBuild(1, 'a', catalog('build', 'new')),
    })

    expect(read('pr-1/index.html')).toBe('new')
    expect(existsSync(path.join(site, 'pr-1', 'old.js'))).toBe(false)
  })

  it('上限を超えるなら置かず、今あるプレビューを古い順に返す', () => {
    catalog('site/pr-10', 'ten', 400)
    catalog('site/pr-9', 'nine', 400)

    const result = update({
      openPullRequests: [9, 10, 11].map((number) => ({ number, sha: 'a' })),
      build: pullRequestBuild(11, 'a', catalog('build', 'eleven', 101)),
    })

    expect(result).toEqual({ changed: false, outcome: 'full', previews: [9, 10], removed: [] })
    expect(existsSync(path.join(site, 'pr-11'))).toBe(false)
  })

  it('差し替えで上限を超えるなら、前のプレビューを残す', () => {
    catalog('site/pr-1', 'old', 800)

    const result = update({
      openPullRequests: [{ number: 1, sha: 'a' }],
      build: pullRequestBuild(1, 'a', catalog('build', 'new', 901)),
    })

    expect(result.outcome).toBe('full')
    expect(read('pr-1/index.html')).toBe('old')
  })

  it('差し替える前のプレビューの大きさは上限に数えない', () => {
    catalog('site/pr-1', 'old', 800)

    const result = update({
      openPullRequests: [{ number: 1, sha: 'a' }],
      build: pullRequestBuild(1, 'a', catalog('build', 'new', 900)),
    })

    expect(result.outcome).toBe('published')
  })

  it.each([
    ['PR が閉じている', []],
    ['PR に新しいコミットがある', [{ number: 1, sha: 'newer' }]],
  ])('%s なら置かない', (_, openPullRequests) => {
    const result = update({
      openPullRequests,
      build: pullRequestBuild(1, 'a', catalog('build', 'one')),
    })

    expect(result).toEqual({ changed: false, outcome: 'outdated', previews: [], removed: [] })
  })

  it('main のカタログがまだないなら、サイトのトップが消えないように止める', () => {
    rmSync(path.join(site, 'index.html'))

    expect(() =>
      update({
        openPullRequests: [{ number: 1, sha: 'a' }],
        build: pullRequestBuild(1, 'a', catalog('build', 'one')),
      })
    ).toThrow('main')
  })
})

describe('main のビルドが届いたとき', () => {
  it('main のカタログだけを差し替え、PR のプレビューと .git を残す', () => {
    writeFileSync(path.join(site, 'old.js'), '')
    writeFileSync(path.join(site, '.git'), 'gitdir')
    catalog('site/pr-1', 'one')

    const result = update({
      openPullRequests: [{ number: 1, sha: 'a' }],
      build: { target: 'main', dir: catalog('build', 'new main') },
    })

    expect(result).toEqual({ changed: true, outcome: 'published', previews: [1], removed: [] })
    expect([read('index.html'), read('pr-1/index.html'), read('.git')]).toEqual([
      'new main',
      'one',
      'gitdir',
    ])
    expect(existsSync(path.join(site, 'old.js'))).toBe(false)
  })
})

describe('閉じた PR のプレビュー', () => {
  it('ビルドがなくても削除し、開いている PR のプレビューは残す', () => {
    catalog('site/pr-1', 'one')
    catalog('site/pr-2', 'two')

    const result = update({ openPullRequests: [{ number: 2, sha: 'b' }] })

    expect(result).toEqual({ changed: true, outcome: 'none', previews: [2], removed: [1] })
    expect(existsSync(path.join(site, 'pr-1'))).toBe(false)
  })

  it('先に削除して、空いた分に新しいプレビューを置く', () => {
    catalog('site/pr-1', 'one', 800)

    const result = update({
      openPullRequests: [{ number: 2, sha: 'b' }],
      build: pullRequestBuild(2, 'b', catalog('build', 'two', 800)),
    })

    expect(result).toEqual({ changed: true, outcome: 'published', previews: [2], removed: [1] })
  })

  it('プレビューがなければ何も変えない', () => {
    expect(update({})).toEqual({ changed: false, outcome: 'none', previews: [], removed: [] })
  })
})
