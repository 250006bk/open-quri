import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useCopiedFlag } from './useCopiedFlag'

describe('useCopiedFlag', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('はじめはコピー済みではない', () => {
    const { result } = renderHook(() => useCopiedFlag())
    expect(result.current[0]).toBe(false)
  })

  it('コピー済みにすると、2秒間はコピー済みのまま保ち、2秒後に戻る', () => {
    const { result } = renderHook(() => useCopiedFlag())

    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)

    act(() => vi.advanceTimersByTime(1999))
    expect(result.current[0]).toBe(true)

    act(() => vi.advanceTimersByTime(1))
    expect(result.current[0]).toBe(false)
  })

  it('続けてコピー済みにすると、最後にコピー済みにしてから2秒間は保つ', () => {
    const { result } = renderHook(() => useCopiedFlag())

    act(() => result.current[1]())
    act(() => vi.advanceTimersByTime(1500))
    act(() => result.current[1]())
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(true)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(false)
  })

  it('コピー済みの表示中にアンマウントすると、戻すためのタイマーを残さない', () => {
    const { result, unmount } = renderHook(() => useCopiedFlag())

    act(() => result.current[1]())
    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })

  it('2秒後に戻ったあとはタイマーを残さない', () => {
    const { result } = renderHook(() => useCopiedFlag())

    act(() => result.current[1]())
    act(() => vi.advanceTimersByTime(2000))

    expect(vi.getTimerCount()).toBe(0)
  })
})
