import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'

interface MaterialLastPageState {
  /**
   * 最後に見ていた 1-based の位置（PDF はページ番号 / notebook はセル番号）。
   * キーは言語版（document）の ID。言語版を返さない旧サーバーでは教材 ID。
   * 永続化済みの値との互換のため、フィールド名は教材 ID 時代のまま残している。
   */
  lastPageByMaterialId: Record<string, number>
  /** 教材の最後に見ていた位置を記録する（同一値の再セットは書き込みごと省略） */
  setLastPage: (key: string, page: number) => void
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
 * 教材の言語版ごとに「最後に見ていた位置」を localStorage に記録するストア。
 *
 * 値は 1-based の位置で、その解釈と検証は読み出し先のビューアの公開契約に任せる。
 * エントリは教材を開くたびに増える一方で削除しない（上限・TTL は意図的に持たない）。
 */
export const useMaterialLastPageStore = create<MaterialLastPageState>()(
  persist(
    (set, get) => ({
      lastPageByMaterialId: {},
      setLastPage: (key, page) => {
        // IO はスクロール中に同じ位置を繰り返し通知する。persist は set() のたびに
        // localStorage へ同期書き込みするため、同一値はここで止めないと描画を阻害する。
        // reducer 内で同一 state を返しても書き込みは省略されない（zustand v5 実測）。
        if (get().lastPageByMaterialId[key] === page) return
        set((state) => ({
          lastPageByMaterialId: { ...state.lastPageByMaterialId, [key]: page },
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
      // 初期状態に捨てる（パース不能な JSON は zustand 側が catch するのでここには来ない）。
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
