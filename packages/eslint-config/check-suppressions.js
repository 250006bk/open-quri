import { readFileSync } from 'node:fs'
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

function main(basePath, headPath) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
  const increases = findIncreases(read(basePath), read(headPath))
  for (const increase of increases) {
    console.error(
      `${headPath}: ${increase.file} ${increase.rule} grew from ${increase.base} to ${increase.head}. Fix the new violation instead of suppressing it.`
    )
  }
  process.exitCode = increases.length > 0 ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [basePath, headPath] = process.argv.slice(2)
  if (!headPath) {
    console.error(
      'Usage: node check-suppressions.js <base-suppressions.json> <head-suppressions.json>'
    )
    process.exit(2)
  }
  main(basePath, headPath)
}
