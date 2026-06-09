import { changelogEntries } from './content'

export const CHANGELOG_PATH = '/changelog'

// 同じ日に複数回更新しても通知ノイズにならないよう、未読通知は日付単位で扱う。
export const CHANGELOG_VERSION = changelogEntries[0]?.date ?? 'initial'
