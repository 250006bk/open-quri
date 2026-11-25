import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface ColabOpenedState {
  /** このブラウザで Colab を開いたことがある教材 ID の集合（教材 ID → true） */
  openedMaterialIds: Record<string, true>
  /** 教材の Colab を開いたことを記録する */
  markColabOpened: (materialId: string) => void
}

/** マイドライブ導線の表示制御だけに使うので DB に持たず、別ブラウザでは導線が出ない（issue #968 で許容済み） */
export const useColabOpenedStore = create<ColabOpenedState>()(
  persist(
    (set) => ({
      openedMaterialIds: {},
      markColabOpened: (materialId) =>
        set((state) =>
          state.openedMaterialIds[materialId]
            ? state
            : { openedMaterialIds: { ...state.openedMaterialIds, [materialId]: true } }
        ),
    }),
    {
      name: 'quri-colab-opened-materials',
      storage: createJSONStorage(() => window.localStorage),
    }
  )
)
