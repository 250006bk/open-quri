import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import type { NoteSortOrder } from '../types'

interface NoteSortOrderState {
  sortOrder: NoteSortOrder
  setSortOrder: (sortOrder: NoteSortOrder) => void
}

/** localStorage を使えない環境があるため、読み書きと削除の失敗は無視する。 */
const safeLocalStorage: StateStorage = {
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
      return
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

/** メモの並び順は端末に保存し、どの教材でも同じ並び順を使う（Story の決定。アカウントには保存しない） */
export const useNoteSortOrderStore = create<NoteSortOrderState>()(
  persist(
    (set) => ({
      sortOrder: 'newest',
      setSortOrder: (sortOrder) => set({ sortOrder }),
    }),
    {
      name: 'quri-note-sort-order',
      storage: createJSONStorage(() => safeLocalStorage),
      merge: (persisted, current) => {
        const saved = (persisted as { sortOrder?: unknown } | null | undefined)?.sortOrder
        return { ...current, sortOrder: saved === 'page' ? 'page' : current.sortOrder }
      },
    }
  )
)
