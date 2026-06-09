import { useCallback, useSyncExternalStore } from 'react'

/** lg ブレークポイント (Tailwind の `lg` = 1024px)。overlay 化レイアウトの境界と一致させる。 */
const DESKTOP_QUERY = '(min-width: 1024px)'

/** SSR / `matchMedia` 非対応環境のガード。subscribe と getSnapshot で共有する。 */
function isMatchMediaSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
}

// SSR ではメディアクエリを評価できないため常に false を返す。
const getServerSnapshot = () => false

/**
 * `matchMedia` を購読し、クエリのマッチ状態をリアクティブに返す。
 *
 * `useSyncExternalStore` で購読するため、リサイズ / 画面回転でクエリの真偽が変わると
 * 再 render される。SSR / `matchMedia` 非対応環境では `false` を返す（ガード込み）。
 *
 * subscribe / getSnapshot は `query` をキーに `useCallback` で安定化する。安定化しないと
 * `useSyncExternalStore` が render ごとに listener を貼り直す（remove→add の churn）。
 *
 * 汎用 hook だが現状の利用は `useIsDesktop` のみ。任意クエリの公開 API を先回りで
 * 提供しない（YAGNI）ため非 export の実装詳細に留める。新たな breakpoint hook が必要に
 * なった時点で export する。
 */
function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      if (!isMatchMediaSupported()) return () => {}
      const mql = window.matchMedia(query)
      mql.addEventListener('change', callback)
      return () => mql.removeEventListener('change', callback)
    },
    [query]
  )

  const getSnapshot = useCallback(
    () => (isMatchMediaSupported() ? window.matchMedia(query).matches : false),
    [query]
  )

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * 現在のビューポートが lg(1024px) 以上か。
 * `layoutStore` の初期判定（`matchMedia('(min-width: 1024px)')`）と境界を揃えている。
 */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY)
}
