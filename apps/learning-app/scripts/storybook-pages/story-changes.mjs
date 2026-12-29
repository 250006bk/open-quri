import { collectImporters, isStoryFile, toRepoPath, traceUsage } from './module-graph.mjs'
import { compareStoryExports } from './story-exports.mjs'

const TEST_FILE = /\.test\.tsx?$/
// pages・app・エントリポイントはデータの取得や部品の組み立てを担い、Story を書く対象ではない
const COMPONENT_FILE =
  /^(apps\/learning-app\/src\/(?!pages\/|app\/|test\/|mocks\/|main\.)|packages\/(ui|material-viewer)\/src\/).*\.tsx$/

function groupStoriesByFile(index) {
  const stories = Object.values(index.entries).filter(({ type }) => type === 'story')
  return Map.groupBy(stories, ({ importPath }) => toRepoPath(importPath))
}

function classifyEditedStories(changes, storiesByFile, readBefore, readAfter) {
  const added = []
  const updated = []
  const relinkedFiles = []
  for (const { path: file, previousPath } of changes) {
    const stories = storiesByFile.get(file)
    if (!stories) continue
    const before = previousPath === null ? '' : readBefore(previousPath)
    const { isAdded, isUpdated, isRelinked } = compareStoryExports(before, readAfter(file))
    if (isRelinked) relinkedFiles.push(file)
    for (const { id, title, name, exportName } of stories) {
      if (isAdded(exportName)) added.push({ id, title, name })
      else if (isUpdated(exportName)) updated.push({ id, title, name })
    }
  }
  return { added, updated, relinkedFiles }
}

function rankAffected(reached, storiesByFile, listedIds) {
  const distances = new Map()
  for (const [file, distance] of reached) {
    distances.set(file, Math.min(distance, distances.get(file) ?? Infinity))
  }
  return [...distances]
    .sort(([fileA, a], [fileB, b]) => a - b || fileA.localeCompare(fileB))
    .flatMap(([file]) => {
      const stories = (storiesByFile.get(file) ?? []).filter(({ id }) => !listedIds.has(id))
      if (stories.length === 0) return []
      return [{ title: stories[0].title, id: stories[0].id, count: stories.length }]
    })
}

/** PR の差分から、追加・更新した Story と、使っている部品が変わって影響を受ける Story を割り出す */
export function findStoryChanges({ changes, index, stats, readBefore, readAfter }) {
  const storiesByFile = groupStoriesByFile(index)
  const present = changes.filter(({ status }) => status !== 'D')
  const { added, updated, relinkedFiles } = classifyEditedStories(
    present,
    storiesByFile,
    readBefore,
    readAfter
  )

  const importers = collectImporters(stats, readAfter)
  const usages = present
    .filter(({ path: file }) => !isStoryFile(file))
    .map(({ path: file }) => traceUsage(file, importers, readAfter))
  const local = usages.filter(({ isShared }) => !isShared)

  return {
    added,
    updated,
    affected: rankAffected(
      [
        ...relinkedFiles.map((file) => [file, 1]),
        ...local.flatMap(({ storyFiles }) => [...storyFiles]),
      ],
      storiesByFile,
      new Set([...added, ...updated].map(({ id }) => id))
    ),
    shared: usages.filter(({ isShared }) => isShared).map(({ file }) => file),
    uncovered: local
      .filter(
        ({ file, storyFiles }) =>
          COMPONENT_FILE.test(file) && !TEST_FILE.test(file) && storyFiles.size === 0
      )
      .map(({ file }) => file),
  }
}
