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

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
}

function readBase(baseRef, path, root) {
  try {
    return JSON.parse(git(['show', `${baseRef}:${path}`], root))
  } catch {
    return undefined
  }
}

function main(baseRef) {
  const root = git(['rev-parse', '--show-toplevel']).trim()
  const paths = git(['ls-files', '-z', '--', ':(glob)**/eslint-suppressions.json'], root)
    .split('\0')
    .filter(Boolean)

  let failed = false
  for (const path of paths) {
    // base にない記録は、その記録を導入する変更なので比べる相手がない
    const base = readBase(baseRef, path, root)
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
