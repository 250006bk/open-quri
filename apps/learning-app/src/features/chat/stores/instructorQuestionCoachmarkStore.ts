import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'

interface InstructorQuestionCoachmarkState {
  dismissed: boolean
  dismiss: () => void
}

/** localStorage が使えない環境があるので、読み書きと削除の失敗を握る。 */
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

/** コーチマーク既読はブラウザ単位のため、DB 保存は採らない。 */
export const useInstructorQuestionCoachmarkStore = create<InstructorQuestionCoachmarkState>()(
  persist(
    (set) => ({
      dismissed: false,
      dismiss: () => set((state) => (state.dismissed ? state : { dismissed: true })),
    }),
    {
      name: 'quri-instructor-question-coachmark',
      storage: createJSONStorage(() => safeLocalStorage),
      merge: (persisted, current) => ({
        ...current,
        dismissed: (persisted as { dismissed?: unknown } | null | undefined)?.dismissed === true,
      }),
    }
  )
)
