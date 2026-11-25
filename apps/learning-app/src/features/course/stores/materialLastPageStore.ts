import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'

interface MaterialLastPageState {
  /** キーはドキュメント ID（旧サーバーでは教材 ID）。名前は永続化済みの値との互換のため教材 ID 時代のまま */
  lastPageByMaterialId: Record<string, number>
  /** 教材の最後に見ていた位置を記録する（同一値の再セットは書き込みごと省略） */
  setLastPage: (key: string, page: number) => void
}

// zustand v5 の persist は setItem の例外を catch せずスクロールハンドラまで伝播するので、握りつぶして永続化だけ諦める
const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name)
    } catch {
      // 読めない環境では「保存なし」として扱う（復元をしないだけで閲覧は正常）
      return null
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value)
    } catch {
      // 書けない環境では永続化のみ諦める（次回リロードで復元されないだけ）
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name)
    } catch {
      // setItem と同じ方針
    }
  },
}

/** 値は 1-based の位置で、解釈と検証はビューアに任せる。エントリは削除せず、上限・TTL も意図的に持たない */
export const useMaterialLastPageStore = create<MaterialLastPageState>()(
  persist(
    (set, get) => ({
      lastPageByMaterialId: {},
      setLastPage: (key, page) => {
        // persist は同一 state を返しても同期書き込みするので、IO が繰り返し通知する同じ位置はここで止める
        if (get().lastPageByMaterialId[key] === page) return
        set((state) => ({
          lastPageByMaterialId: { ...state.lastPageByMaterialId, [key]: page },
        }))
      },
    }),
    {
      name: 'quri-material-last-page',
      storage: createJSONStorage(() => safeLocalStorage),
      // 構造の壊れた保存値は既定の浅い merge だと初期値を上書きし、読み出しを TypeError で落とす
      merge: (persisted, current) => {
        const container = (persisted as { lastPageByMaterialId?: unknown } | null | undefined)
          ?.lastPageByMaterialId
        const isValidContainer =
          typeof container === 'object' && container !== null && !Array.isArray(container)
        return {
          ...current,
          lastPageByMaterialId: isValidContainer
            ? (container as Record<string, number>)
            : current.lastPageByMaterialId,
        }
      },
    }
  )
)
