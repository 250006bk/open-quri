import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface ColabOpenedState {
  /** このブラウザで Colab を開いたことがある教材 ID の集合（教材 ID → true） */
  openedMaterialIds: Record<string, true>
  /** 教材の Colab を開いたことを記録する */
  markColabOpened: (materialId: string) => void
}

/**
 * 「この教材の Colab をこのブラウザで開いたことがあるか」を localStorage に記録するストア。
 *
 * Colab 遷移後に「マイドライブを開く」導線を出すかどうかの表示制御だけに使う。
 * DB には保持しないため別ブラウザでは導線が出ない（issue #968 で許容済み）。
 */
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
