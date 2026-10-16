import { describe, it, expect, beforeEach } from 'vitest'
import { toUiLocale, useLocaleStore } from './localeStore'

// マスタ外のため辞書を置けない = 辞書の無い言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

describe('localeStore', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'ja' })
  })

  it('既定値は ja', () => {
    expect(useLocaleStore.getState().locale).toBe('ja')
  })

  it('setLocale で en に切り替わる', () => {
    useLocaleStore.getState().setLocale('en')
    expect(useLocaleStore.getState().locale).toBe('en')
  })

  it('setLocale で ja に戻せる', () => {
    useLocaleStore.setState({ locale: 'en' })
    useLocaleStore.getState().setLocale('ja')
    expect(useLocaleStore.getState().locale).toBe('ja')
  })
})

describe('toUiLocale', () => {
  it('toUiLocale は辞書がある言語をそのまま返す', () => {
    expect(toUiLocale('ja')).toBe('ja')
    expect(toUiLocale('en')).toBe('en')
  })

  it('toUiLocale は辞書が無い言語を en に倒す', () => {
    expect(toUiLocale(NO_DICTIONARY_LOCALE)).toBe('en')
  })
})
