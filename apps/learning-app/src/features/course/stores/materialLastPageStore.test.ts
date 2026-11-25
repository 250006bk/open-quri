import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMaterialLastPageStore } from './materialLastPageStore'

describe('materialLastPageStore', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useMaterialLastPageStore.setState({ lastPageByMaterialId: {} })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('初期状態ではどの教材もページが保存されていない', () => {
    expect(useMaterialLastPageStore.getState().lastPageByMaterialId).toEqual({})
  })

  it('setLastPage で教材の最後に見ていたページ番号が保存される', () => {
    useMaterialLastPageStore.getState().setLastPage('mat-1', 10)
    expect(useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(10)
  })

  it('教材ごとに独立して保存される', () => {
    const { setLastPage } = useMaterialLastPageStore.getState()
    setLastPage('mat-1', 5)
    setLastPage('mat-2', 9)
    expect(useMaterialLastPageStore.getState().lastPageByMaterialId).toEqual({
      'mat-1': 5,
      'mat-2': 9,
    })
  })

  it('同じページ番号の再セットでは localStorage への書き込みが発生しない', () => {
    // IO はスクロール中に同じページを繰り返し通知し、同期書き込みは描画を阻害する（issue #1211 AC）
    useMaterialLastPageStore.getState().setLastPage('mat-1', 5)
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    useMaterialLastPageStore.getState().setLastPage('mat-1', 5)
    expect(setItemSpy).not.toHaveBeenCalled()
  })

  it('異なるページ番号への更新では localStorage に書き込まれる', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    useMaterialLastPageStore.getState().setLastPage('mat-1', 5)
    expect(setItemSpy).toHaveBeenCalledTimes(1)
    useMaterialLastPageStore.getState().setLastPage('mat-1', 6)
    expect(setItemSpy).toHaveBeenCalledTimes(2)
    expect(useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(6)
  })

  it('localStorage.setItem が例外を投げても（quota 超過等）クラッシュせず、メモリ上の状態は更新される', () => {
    // 閲覧は継続し、永続化のみ諦める（issue #1211 AC）
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })
    expect(() => useMaterialLastPageStore.getState().setLastPage('mat-1', 5)).not.toThrow()
    expect(useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(5)
  })

  it('保存した値が localStorage に永続化され、新しい store 生成（リロード相当）で復元される', async () => {
    useMaterialLastPageStore.getState().setLastPage('mat-1', 12)
    vi.resetModules()
    const fresh = await import('./materialLastPageStore')
    expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(12)
  })

  it('localStorage.getItem が例外を投げる環境でも store 生成はクラッシュせず初期状態で動く', async () => {
    // アクセス拒否環境では getItem も throw し得る。復元しないだけで閲覧は続ける（issue #1211 AC）
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('access denied', 'SecurityError')
    })
    vi.resetModules()
    const fresh = await import('./materialLastPageStore')
    expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId).toEqual({})
    // 読めなくても書き込み（メモリ state 更新）は継続する
    getItemSpy.mockRestore()
    expect(() => fresh.useMaterialLastPageStore.getState().setLastPage('mat-1', 3)).not.toThrow()
    expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(3)
  })

  it('localStorage の JSON が壊れていても store 生成はクラッシュせず初期状態にフォールバックする', async () => {
    window.localStorage.setItem('quri-material-last-page', '{broken json')
    vi.resetModules()
    const fresh = await import('./materialLastPageStore')
    expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId).toEqual({})
  })

  it.each([
    ['null', JSON.stringify({ state: { lastPageByMaterialId: null }, version: 0 })],
    ['数値', JSON.stringify({ state: { lastPageByMaterialId: 3 }, version: 0 })],
    ['文字列', JSON.stringify({ state: { lastPageByMaterialId: 'abc' }, version: 0 })],
    ['配列', JSON.stringify({ state: { lastPageByMaterialId: [7] }, version: 0 })],
  ])(
    'パース可能でも構造が壊れた保存値（container が %s）は初期状態にフォールバックし、読み書きが継続する',
    async (_label, storedJson) => {
      // パース不能な JSON は zustand が catch するが、構造だけ不正な値は浅い merge を素通りする（issue #1211 AC）
      window.localStorage.setItem('quri-material-last-page', storedJson)
      vi.resetModules()
      const fresh = await import('./materialLastPageStore')
      expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId).toEqual({})
      // 読み出しも書き込みもクラッシュせず、その後の保存が機能する（自己修復）
      expect(() => fresh.useMaterialLastPageStore.getState().setLastPage('mat-1', 5)).not.toThrow()
      expect(fresh.useMaterialLastPageStore.getState().lastPageByMaterialId['mat-1']).toBe(5)
    }
  )

  it('構造が壊れた保存値でも正常な教材エントリは…ではなく、container ごと捨てて初期状態から始める', async () => {
    // container が不正ならエントリも信頼できず、復元しないだけで閲覧は続くので部分救済はしない
    window.localStorage.setItem(
      'quri-material-last-page',
      JSON.stringify({ state: { lastPageByMaterialId: null, junk: true }, version: 0 })
    )
    vi.resetModules()
    const fresh = await import('./materialLastPageStore')
    const state = fresh.useMaterialLastPageStore.getState()
    expect(state.lastPageByMaterialId).toEqual({})
    expect('junk' in state).toBe(false)
  })
})
