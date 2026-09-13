import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { CHANGELOG_VERSION } from '../constants'
import { readSeenVersion, safeLocalStorage } from './seenStorage'

interface ChangelogSeenState {
  seenVersion: string | null
  markCurrentVersionSeen: () => void
}

export const useChangelogSeenStore = create<ChangelogSeenState>()(
  persist(
    (set) => ({
      seenVersion: null,
      markCurrentVersionSeen: () => set({ seenVersion: CHANGELOG_VERSION }),
    }),
    {
      name: 'quri-changelog-seen-version',
      storage: createJSONStorage(() => safeLocalStorage),
      merge: (persisted, current) => ({
        ...current,
        seenVersion: readSeenVersion(persisted),
      }),
    }
  )
)
