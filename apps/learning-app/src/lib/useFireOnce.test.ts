import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useFireOnce } from './useFireOnce'

describe('useFireOnce', () => {
  it('ready が true になると effect を 1 回呼ぶ', () => {
    const effect = vi.fn()
    renderHook(({ ready }) => useFireOnce(ready, effect), {
      initialProps: { ready: true },
    })
    expect(effect).toHaveBeenCalledTimes(1)
  })

  it('ready が false の間は effect を呼ばない', () => {
    const effect = vi.fn()
    renderHook(({ ready }) => useFireOnce(ready, effect), {
      initialProps: { ready: false },
    })
    expect(effect).not.toHaveBeenCalled()
  })

  it('ready が false → true で 1 回だけ発火する', () => {
    const effect = vi.fn()
    const { rerender } = renderHook(({ ready }) => useFireOnce(ready, effect), {
      initialProps: { ready: false },
    })
    expect(effect).not.toHaveBeenCalled()
    rerender({ ready: true })
    expect(effect).toHaveBeenCalledTimes(1)
  })

  it('再レンダーが発生しても effect は 1 回しか呼ばれない', () => {
    const effect = vi.fn()
    const { rerender } = renderHook(({ ready }) => useFireOnce(ready, effect), {
      initialProps: { ready: true },
    })
    rerender({ ready: true })
    rerender({ ready: true })
    expect(effect).toHaveBeenCalledTimes(1)
  })

  it('resetKey が変わると次回 ready 時に再度 1 回発火する', () => {
    const effect = vi.fn()
    const { rerender } = renderHook(
      ({ ready, key }: { ready: boolean; key: string }) => useFireOnce(ready, effect, key),
      { initialProps: { ready: true, key: 'mat-a' } }
    )
    expect(effect).toHaveBeenCalledTimes(1)

    // 同一 key で再レンダー → 追加発火しない
    rerender({ ready: true, key: 'mat-a' })
    expect(effect).toHaveBeenCalledTimes(1)

    // key が変わると再度 1 回発火
    rerender({ ready: true, key: 'mat-b' })
    expect(effect).toHaveBeenCalledTimes(2)

    // 新しい key で再レンダー → 追加発火しない
    rerender({ ready: true, key: 'mat-b' })
    expect(effect).toHaveBeenCalledTimes(2)
  })

  it('resetKey が変わっても ready が false なら発火しない', () => {
    const effect = vi.fn()
    const { rerender } = renderHook(
      ({ ready, key }: { ready: boolean; key: string }) => useFireOnce(ready, effect, key),
      { initialProps: { ready: true, key: 'mat-a' } }
    )
    expect(effect).toHaveBeenCalledTimes(1)

    // key 変化 + ready false → 発火しない
    rerender({ ready: false, key: 'mat-b' })
    expect(effect).toHaveBeenCalledTimes(1)

    // ready が再び true に → 発火
    rerender({ ready: true, key: 'mat-b' })
    expect(effect).toHaveBeenCalledTimes(2)
  })

  it('最新の effect closure が呼ばれる (useEffectEvent 経由)', () => {
    let captured: number | null = null
    const { rerender } = renderHook(
      ({ ready, value }: { ready: boolean; value: number }) =>
        useFireOnce(ready, () => {
          captured = value
        }),
      { initialProps: { ready: false, value: 1 } }
    )
    rerender({ ready: false, value: 42 })
    rerender({ ready: true, value: 42 })
    expect(captured).toBe(42)
  })
})
