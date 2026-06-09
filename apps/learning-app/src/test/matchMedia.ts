import { vi } from 'vitest'

/**
 * `window.matchMedia` を stub する共通テストヘルパー。
 *
 * `useIsDesktop` / `useMediaQuery` は `useSyncExternalStore` で matchMedia を購読し、
 * getSnapshot ごとに `matchMedia(query).matches` を読み直す。本ヘルパーは query ごとに
 * マッチ状態を1つ持ち、`setMatches` で change リスナーを発火することで
 * リサイズ / 画面回転を再現できる。
 *
 * 初期マウント値だけ確認したいテストは返り値を捨てて `stubMatchMedia(isDesktop)` を呼ぶだけでよい。
 * change 追従やリスナー解除を検証したいテストは返り値の control を使う。
 *
 * teardown は呼び出し側で行う（既存テストは `beforeEach` の `vi.unstubAllGlobals()` に委ねている）。
 *
 * @param initialMatches クエリの初期マッチ状態（`useIsDesktop` では true=デスクトップ / false=モバイル）
 */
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
