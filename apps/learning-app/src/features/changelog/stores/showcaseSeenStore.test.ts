import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useShowcaseSeenStore } from './showcaseSeenStore'

const STORAGE_KEY = 'quri-update-showcase-seen'

describe('showcaseSeenStore', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useShowcaseSeenStore.setState({ seenIds: [] })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('初期状態では何も見ていない', () => {
    expect(useShowcaseSeenStore.getState().seenIds).toEqual([])
  })

  it('markSeen で渡した告知が既読として記録される', () => {
    useShowcaseSeenStore.getState().markSeen('colab-2026-08-16')
    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['colab-2026-08-16'])
  })

  it('別の告知を markSeen しても、前に見た告知は残る（1 件ずつ順に出すため）', () => {
    useShowcaseSeenStore.getState().markSeen('older')
    useShowcaseSeenStore.getState().markSeen('newer')
    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['older', 'newer'])
  })

  it('同じ告知を二度 markSeen しても重複しない', () => {
    useShowcaseSeenStore.getState().markSeen('same')
    useShowcaseSeenStore.getState().markSeen('same')
    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['same'])
  })

  it('記録が localStorage に永続化され、新しい store 生成（リロード相当）で復元される', async () => {
    useShowcaseSeenStore.getState().markSeen('colab-2026-08-16')
    vi.resetModules()
    const fresh = await import('./showcaseSeenStore')
    expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual(['colab-2026-08-16'])
  })

  it('localStorage.setItem が例外を投げても（quota 超過等）クラッシュせず、メモリ上は既読になる', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })
    expect(() => useShowcaseSeenStore.getState().markSeen('colab-2026-08-16')).not.toThrow()
    expect(useShowcaseSeenStore.getState().seenIds).toEqual(['colab-2026-08-16'])
  })

  it('localStorage.getItem が例外を投げる環境でも store 生成はクラッシュせず、何も見ていない状態から始まる', async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('access denied', 'SecurityError')
    })
    vi.resetModules()
    const fresh = await import('./showcaseSeenStore')
    expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual([])
    getItemSpy.mockRestore()
    expect(() => fresh.useShowcaseSeenStore.getState().markSeen('colab-2026-08-16')).not.toThrow()
  })

  it('localStorage の JSON が壊れていても store 生成はクラッシュせず、何も見ていない状態から始まる', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken json')
    vi.resetModules()
    const fresh = await import('./showcaseSeenStore')
    expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual([])
  })

  it.each([
    ['文字列', 'colab-2026-08-16'],
    ['数値', 20260816],
    ['真偽値', true],
    ['オブジェクト', { id: 'colab-2026-08-16' }],
  ])(
    'パース可能でも型が壊れた保存値（seenIds が %s）は捨てて、何も見ていない状態から始まる',
    async (_label, storedIds) => {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ state: { seenIds: storedIds }, version: 0 })
      )
      vi.resetModules()
      const fresh = await import('./showcaseSeenStore')
      expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual([])
      expect(() => fresh.useShowcaseSeenStore.getState().markSeen('colab-2026-08-16')).not.toThrow()
      expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual(['colab-2026-08-16'])
    }
  )

  it('配列の中に文字列でない要素が混ざっていたら、その要素だけ捨てる', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { seenIds: ['kept', 42, null, 'also-kept'] }, version: 0 })
    )
    vi.resetModules()
    const fresh = await import('./showcaseSeenStore')
    expect(fresh.useShowcaseSeenStore.getState().seenIds).toEqual(['kept', 'also-kept'])
  })
})
