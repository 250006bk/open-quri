import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'

interface MaterialLastPageState {
  /** materialId → 最後に見ていた 1-based ページ番号 */
  lastPageByMaterialId: Record<string, number>
  /** 教材の最後に見ていたページ番号を記録する（同一値の再セットは書き込みごと省略） */
  setLastPage: (materialId: string, page: number) => void
}

/**
 * localStorage が使えない環境でも閲覧を壊さないための安全ラッパ。
 *
 * zustand v5 の persist は set() のたびに storage.setItem を同期呼び出しし、その例外を
 * catch しない。プライベートモードや quota 超過で setItem が投げると、そのままスクロール
 * ハンドラまで同期伝播してクラッシュするため、ここで握りつぶして「永続化のみ諦める」
 * （閲覧機能は継続する — issue #1211 の受け入れ条件）。
 * hydration 時の JSON 破損は zustand 側が catch して初期状態に戻すので、ここでは扱わない。
 */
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

/**
 * 教材ごとに「最後に見ていたページ番号」を localStorage に記録するストア。
 *
 * PDF 教材（full モード）のリロード・再訪時に前回位置から読み再開するために使う
 * （issue #1211）。DB には保持しないため別ブラウザ・別デバイスには引き継がれない。
 * エントリは教材を開くたびに増える一方で削除しない（1 エントリ数十バイト × 現実の
 * 教材数では localStorage 上限に遠く及ばないため、上限・TTL は意図的に持たない）。
 */
export const useMaterialLastPageStore = create<MaterialLastPageState>()(
  persist(
    (set, get) => ({
      lastPageByMaterialId: {},
      setLastPage: (materialId, page) => {
        // IO はスクロール中に同じページ番号を繰り返し通知する。persist は set() のたびに
        // localStorage へ同期書き込みするため、同一値はここで止めないと描画を阻害する。
        // reducer 内で同一 state を返しても書き込みは省略されない（zustand v5 実測）。
        if (get().lastPageByMaterialId[materialId] === page) return
        set((state) => ({
          lastPageByMaterialId: { ...state.lastPageByMaterialId, [materialId]: page },
        }))
      },
    }),
    {
      name: 'quri-material-last-page',
      storage: createJSONStorage(() => safeLocalStorage),
      // 「パースはできるが構造が壊れている」保存値（lastPageByMaterialId が null・数値・
      // 文字列・配列等）は、既定の浅い merge（{...current, ...persisted}）だと初期値 {} を
      // そのまま上書きし、読み出し側の全経路（selector / setLastPage の現在値比較）を
      // 実行時 TypeError で落とす。container が plain object のときだけ採用し、それ以外は
      // 初期状態に捨てる（issue #1211 AC: 不正な保存値でもクラッシュせず 1 ページ目から。
      // パース不能な JSON は zustand 側が catch するのでここには来ない）。
      // 個々の値（ページ番号）の検証は読み出し先の PdfViewer（initialPage 契約）が担う。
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
