import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { findStoryChanges } from './story-changes.mjs'

const [indexPath, statsPath, outputPath] = process.argv.slice(2)
// pull_request で checkout されるのは base と合わせたコミットなので、1 つ目の親との差分が PR の差分になる
const BASE = 'HEAD^1'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 })
const root = git('rev-parse', '--show-toplevel').trim()
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

function listChanges() {
  const fields = git('diff', '--name-status', '-z', '--find-renames', BASE, 'HEAD').split('\0')
  const changes = []
  while (fields.length > 1) {
    const status = fields.shift()[0]
    const previousPath = status === 'A' ? null : fields[0]
    if (status === 'R') fields.shift()
    changes.push({ status, path: fields.shift(), previousPath })
  }
  return changes
}

const changes = findStoryChanges({
  changes: listChanges(),
  index: readJson(indexPath),
  stats: readJson(statsPath),
  readBefore: (file) => git('show', `${BASE}:${file}`),
  readAfter: (file) => {
    const absolute = path.join(root, file)
    return existsSync(absolute) ? readFileSync(absolute, 'utf8') : ''
  },
})
console.log(JSON.stringify(changes, null, 2))
writeFileSync(outputPath, JSON.stringify(changes))
