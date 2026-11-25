import { vi } from 'vitest'

/** teardown は呼び出し側の `vi.unstubAllGlobals()` に任せる。 */
export function stubMatchMedia(initialMatches = false): {
  /** change リスナーを発火してマッチ状態を更新する（リサイズ / 画面回転の再現）。 */
  setMatches: (next: boolean) => void
  /** 直近に `matchMedia` へ渡された query 文字列（クエリ指定の検証用）。 */
  readonly lastQuery: string | null
  /** 現在登録中の change リスナー数（解除・リーク防止の検証用）。 */
  readonly listenerCount: number
} {
  let matches = initialMatches
  let lastQuery: string | null = null
  const listeners = new Set<() => void>()

  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      lastQuery = query
      return {
        get matches() {
          return matches
        },
        media: query,
        onchange: null,
        addEventListener: (_event: string, cb: () => void) => listeners.add(cb),
        removeEventListener: (_event: string, cb: () => void) => listeners.delete(cb),
        addListener: (cb: () => void) => listeners.add(cb),
        removeListener: (cb: () => void) => listeners.delete(cb),
        dispatchEvent: () => true,
      } as unknown as MediaQueryList
    })
  )

  return {
    setMatches(next: boolean) {
      matches = next
      listeners.forEach((listener) => listener())
    },
    get lastQuery() {
      return lastQuery
    },
    get listenerCount() {
      return listeners.size
    },
  }
}
