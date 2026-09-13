import type { StateStorage } from 'zustand/middleware'

// persist が localStorage 例外を処理しないので、ここで吸収する
export const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value)
    } catch {
      // localStorage が使えない環境があるので、永続化失敗は無視する
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name)
    } catch {
      return
    }
  },
}

// 型が壊れた保存値をそのまま採ると比較先の型が合わず、「常に未読」か「常に既読」に倒れる
export function readSeenVersion(persisted: unknown): string | null {
  const seenVersion = (persisted as { seenVersion?: unknown } | null | undefined)?.seenVersion
  return typeof seenVersion === 'string' ? seenVersion : null
}

export function readSeenIds(persisted: unknown): string[] {
  const seenIds = (persisted as { seenIds?: unknown } | null | undefined)?.seenIds
  if (!Array.isArray(seenIds)) return []
  return seenIds.filter((id): id is string => typeof id === 'string')
}
