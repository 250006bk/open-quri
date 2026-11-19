import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export function findIncreases(base, head) {
  return Object.entries(head).flatMap(([file, rules]) =>
    Object.entries(rules)
      .map(([rule, { count }]) => ({
        file,
        rule,
        base: base[file]?.[rule]?.count ?? 0,
        head: count,
      }))
      .filter((entry) => entry.head > entry.base)
  )
}

const GIT_NAME = /^[A-Za-z0-9_./][A-Za-z0-9_./-]*$/

function assertGitName(value) {
  if (!GIT_NAME.test(value)) {
    console.error(`Refusing to pass ${JSON.stringify(value)} to git.`)
    process.exit(2)
  }
  return value
}

function git(args, cwd, input = '') {
  return execFileSync('git', args, {
    cwd,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'ignore'],
  })
}

function resolveCommit(ref, root) {
  const [commit, type] = git(['cat-file', '--batch-check'], root, `${ref}^{commit}\n`).split(' ')
  if (type !== 'commit') {
    console.error(`Base commit not found: ${ref}`)
    process.exit(2)
  }
  return assertGitName(commit)
}

function readBase(baseCommit, path, root) {
  const [, , blob] = git(['ls-tree', baseCommit, '--', path], root).split(/\s+/)
  return blob ? JSON.parse(git(['cat-file', 'blob', assertGitName(blob)], root)) : undefined
}

function main(baseRef) {
  const root = git(['rev-parse', '--show-toplevel']).trim()
  const baseCommit = resolveCommit(assertGitName(baseRef), root)
  const paths = git(['ls-files', '-z', '--', ':(glob)**/eslint-suppressions.json'], root)
    .split('\0')
    .filter(Boolean)
    .map(assertGitName)

  let failed = false
  for (const path of paths) {
    // base にない記録は、その記録を導入する変更なので比べる相手がない
    const base = readBase(baseCommit, path, root)
    if (!base) continue
    const head = JSON.parse(readFileSync(join(root, path), 'utf8'))
    for (const increase of findIncreases(base, head)) {
      failed = true
      console.error(
        `${path}: ${increase.file} ${increase.rule} grew from ${increase.base} to ${increase.head}. Fix the new violation instead of suppressing it.`
      )
    }
  }
  process.exitCode = failed ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) {
    console.error('Usage: node check-suppressions.js <base-ref>')
    process.exit(2)
  }
  main(process.argv[2])
}
