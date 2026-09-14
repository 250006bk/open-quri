import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHANGELOG_VERSION } from '../constants'
import { useChangelogSeenStore } from './changelogSeenStore'

const STORAGE_KEY = 'quri-changelog-seen-version'

describe('changelogSeenStore', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useChangelogSeenStore.setState({ seenVersion: null })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('初期状態では未読（既読の版を持たない）', () => {
    expect(useChangelogSeenStore.getState().seenVersion).toBeNull()
  })

  it('markCurrentVersionSeen で現在の版が既読として記録される', () => {
    useChangelogSeenStore.getState().markCurrentVersionSeen()
    expect(useChangelogSeenStore.getState().seenVersion).toBe(CHANGELOG_VERSION)
  })

  it('localStorage.setItem が例外を投げても（quota 超過等）クラッシュせず、メモリ上は既読になる', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })
    expect(() => useChangelogSeenStore.getState().markCurrentVersionSeen()).not.toThrow()
    expect(useChangelogSeenStore.getState().seenVersion).toBe(CHANGELOG_VERSION)
  })

  it('localStorage.getItem が例外を投げる環境でも store 生成はクラッシュせず未読から始まる', async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('access denied', 'SecurityError')
    })
    vi.resetModules()
    const fresh = await import('./changelogSeenStore')
    expect(fresh.useChangelogSeenStore.getState().seenVersion).toBeNull()
    getItemSpy.mockRestore()
    expect(() => fresh.useChangelogSeenStore.getState().markCurrentVersionSeen()).not.toThrow()
  })

  it('localStorage の JSON が壊れていても store 生成はクラッシュせず未読から始まる', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken json')
    vi.resetModules()
    const fresh = await import('./changelogSeenStore')
    expect(fresh.useChangelogSeenStore.getState().seenVersion).toBeNull()
  })

  it.each([
    ['数値', 20260816],
    ['真偽値', true],
    ['オブジェクト', { date: '2026-08-16' }],
    ['配列', ['2026-08-16']],
  ])(
    'パース可能でも型が壊れた保存値（seenVersion が %s）は捨てて未読から始まる',
    async (_label, storedVersion) => {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ state: { seenVersion: storedVersion }, version: 0 })
      )
      vi.resetModules()
      const fresh = await import('./changelogSeenStore')
      expect(fresh.useChangelogSeenStore.getState().seenVersion).toBeNull()
    }
  )
})
