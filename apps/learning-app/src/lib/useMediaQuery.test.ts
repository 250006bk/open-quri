import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { stubMatchMedia } from '@/test/matchMedia'
import { useIsDesktop } from './useMediaQuery'

let mql: ReturnType<typeof stubMatchMedia>

beforeEach(() => {
  // デフォルトはモバイル（false）。初期 true が必要なテストは個別に再 stub する。
  mql = stubMatchMedia(false)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useIsDesktop', () => {
  it('lg(1024px) クエリで判定する', () => {
    renderHook(() => useIsDesktop())
    expect(mql.lastQuery).toBe('(min-width: 1024px)')
  })

  it('初期マウント時、ビューポートが lg 以上なら true を返す', () => {
    mql = stubMatchMedia(true)
    const { result } = renderHook(() => useIsDesktop())
    expect(result.current).toBe(true)
  })

  it('ビューポートが lg 未満なら false、跨いだら true に追従する', () => {
    const { result } = renderHook(() => useIsDesktop())
    expect(result.current).toBe(false)

    act(() => mql.setMatches(true))
    expect(result.current).toBe(true)
  })

  // 非 export の useMediaQuery が担うリスナー解除（churn / リーク防止）を
  // 公開 hook の useIsDesktop 経由で守る。
  it('アンマウントで change リスナーを解除する', () => {
    const { unmount } = renderHook(() => useIsDesktop())
    expect(mql.listenerCount).toBe(1)

    unmount()
    expect(mql.listenerCount).toBe(0)
  })
})
