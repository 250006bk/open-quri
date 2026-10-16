import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetUserSettingsState, resolveLocalized, setCurrentLocale } from './users'

describe('resolveLocalized', () => {
  beforeEach(() => {
    // currentLocale を 'ja' に戻す
    resetUserSettingsState()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('viewer locale (ja) の値を返す', () => {
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('確率論')
  })

  it('viewer locale (en) の値を返す', () => {
    setCurrentLocale('en')
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('Probability')
  })

  it('viewer locale が欠落していれば他 locale にフォールバックする', () => {
    setCurrentLocale('en')
    // en viewer だが en が無い → ja にフォールバック
    expect(resolveLocalized({ ja: '確率論' })).toBe('確率論')
  })

  it('viewer locale (fr) の値が無ければ en → ja の順にフォールバックする', () => {
    setCurrentLocale('fr')
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('Probability')
    expect(resolveLocalized({ ja: '確率論' })).toBe('確率論')
  })

  it('両 locale とも欠落した場合は空文字を返し console.warn を出力する', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveLocalized({})).toBe('')
    expect(warnSpy).toHaveBeenCalledOnce()
  })
})
