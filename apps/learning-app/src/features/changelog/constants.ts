import { changelogEntries } from './content'
import type { ChangelogEntry, ChangelogShowcase } from './types'

export type ShowcaseEntry = ChangelogEntry & { showcase: ChangelogShowcase }

export const CHANGELOG_PATH = '/changelog'

// 同じ日に複数回更新しても通知ノイズにならないよう、未読通知は日付単位で扱う。
export const CHANGELOG_VERSION = changelogEntries[0]?.date ?? 'initial'

// 縮めると、週 1 回の講義に合わせて開く学習者が 1 度も見ずに終わりうる
export const SHOWCASE_WINDOW_DAYS = 14

// 並び順で選ぶと、エントリを先頭以外に挿した時点で古い告知を先に出す
export const SHOWCASE_ENTRIES: ShowcaseEntry[] = changelogEntries
  .filter((entry): entry is ShowcaseEntry => entry.showcase !== undefined)
  .sort((a, b) => b.date.localeCompare(a.date))
