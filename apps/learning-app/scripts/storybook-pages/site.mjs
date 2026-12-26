import { cpSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'

const PREVIEW_DIR = /^pr-(\d+)$/

/** GitHub Pages のサイトの上限は 1 GB。main のカタログが次の公開で大きくなっても超えないよう、余裕を残す */
export const SITE_LIMIT_BYTES = 950_000_000

const previewDir = (siteDir, number) => path.join(siteDir, `pr-${number}`)

function listPreviews(siteDir) {
  return readdirSync(siteDir)
    .flatMap((name) => PREVIEW_DIR.exec(name)?.[1] ?? [])
    .map(Number)
    .sort((a, b) => a - b)
}

function sizeOf(target) {
  if (!existsSync(target)) return 0
  const stat = statSync(target)
  if (!stat.isDirectory()) return stat.size
  return readdirSync(target).reduce((total, name) => total + sizeOf(path.join(target, name)), 0)
}

function placeMain(siteDir, buildDir) {
  for (const name of readdirSync(siteDir)) {
    if (name === '.git' || PREVIEW_DIR.test(name)) continue
    rmSync(path.join(siteDir, name), { recursive: true })
  }
  cpSync(buildDir, siteDir, { recursive: true })
}

function placePreview(siteDir, build, openPullRequests, limitBytes) {
  const isCurrent = openPullRequests.some(
    ({ number, sha }) => number === build.number && sha === build.sha
  )
  if (!isCurrent) return 'outdated'
  if (!existsSync(path.join(siteDir, 'index.html'))) {
    throw new Error(
      'main のカタログがまだ公開されていません。先に main で Storybook Build を実行してください'
    )
  }

  const target = previewDir(siteDir, build.number)
  if (sizeOf(siteDir) - sizeOf(target) + sizeOf(build.dir) > limitBytes) return 'full'

  rmSync(target, { recursive: true, force: true })
  cpSync(build.dir, target, { recursive: true })
  return 'published'
}

function placeBuild(siteDir, build, openPullRequests, limitBytes) {
  if (build === null) return 'none'
  if (build.target === 'pull-request') {
    return placePreview(siteDir, build, openPullRequests, limitBytes)
  }
  placeMain(siteDir, build.dir)
  return 'published'
}

/** main をルートに、PR を pr-<番号> に置いたサイトを更新する。閉じた PR のプレビューは、届いたビルドによらず毎回片付ける */
export function updateSite({ siteDir, openPullRequests, build, limitBytes }) {
  const openNumbers = new Set(openPullRequests.map(({ number }) => number))
  const removed = listPreviews(siteDir).filter((number) => !openNumbers.has(number))
  for (const number of removed) rmSync(previewDir(siteDir, number), { recursive: true })

  const outcome = placeBuild(siteDir, build, openPullRequests, limitBytes)
  return {
    changed: removed.length > 0 || outcome === 'published',
    outcome,
    previews: listPreviews(siteDir),
    removed,
  }
}
