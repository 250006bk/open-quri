import { useCallback, useSyncExternalStore } from 'react'

/** lg ブレークポイント (Tailwind の `lg` = 1024px)。overlay 化レイアウトの境界と一致させる。 */
const DESKTOP_QUERY = '(min-width: 1024px)'

/** SSR / `matchMedia` 非対応環境のガード。subscribe と getSnapshot で共有する。 */
function isMatchMediaSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
}

// SSR ではメディアクエリを評価できないため常に false を返す。
const getServerSnapshot = () => false

function useMediaQuery(query: string): boolean {
  // query ごとに useCallback で安定化しないと、useSyncExternalStore が render ごとに listener を貼り直す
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

/** `layoutStore` の初期判定と同じ lg (1024px) を境界にする。 */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY)
}
