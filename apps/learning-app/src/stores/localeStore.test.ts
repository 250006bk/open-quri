import { describe, it, expect, beforeEach } from 'vitest'
import { useLocaleStore } from './localeStore'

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
