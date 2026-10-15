import { describe, it, expect, beforeEach } from 'vitest'
import { isUiLocale, toUiLocale, useLocaleStore } from './localeStore'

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

describe('isUiLocale / toUiLocale', () => {
  it('isUiLocale は辞書を持つ言語 (ja / en) だけ true', () => {
    expect(isUiLocale('ja')).toBe(true)
    expect(isUiLocale('en')).toBe(true)
    expect(isUiLocale('fr')).toBe(false)
  })

  it('toUiLocale は辞書がある言語をそのまま返す', () => {
    expect(toUiLocale('ja')).toBe('ja')
    expect(toUiLocale('en')).toBe('en')
  })

  it('toUiLocale は辞書が無い言語を en に倒す', () => {
    expect(toUiLocale('fr')).toBe('en')
  })
})
