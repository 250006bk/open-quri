import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { readSeenIds, safeLocalStorage } from './seenStorage'

interface ShowcaseSeenState {
  seenIds: string[]
  markSeen: (id: string) => void
}

// changelogSeenStore（全履歴向けの未読ドット）とは役割が違うため統合しない
export const useShowcaseSeenStore = create<ShowcaseSeenState>()(
  persist(
    (set) => ({
      seenIds: [],
      // 最後の告知だけを記録すると、以前見た告知が再表示される
      markSeen: (id) =>
        set((state) => (state.seenIds.includes(id) ? state : { seenIds: [...state.seenIds, id] })),
    }),
    {
      name: 'quri-update-showcase-seen',
      storage: createJSONStorage(() => safeLocalStorage),
      merge: (persisted, current) => ({
        ...current,
        seenIds: readSeenIds(persisted),
      }),
    }
  )
)
