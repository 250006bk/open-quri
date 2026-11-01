import { beforeEach, describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import { useDirection } from '@radix-ui/react-direction'

import { LocaleProvider } from './LocaleProvider'
import { applyLocale } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'

function DirectionProbe() {
  return <span>{useDirection()}</span>
}

describe('LocaleProvider', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'ja' })
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('表示辞書のない ar は en/ltr を同期する', () => {
    render(
      <LocaleProvider>
        <DirectionProbe />
      </LocaleProvider>
    )

    act(() => applyLocale('ar'))

    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.body.textContent).toBe('ltr')
  })

  it('言語マスタにない locale は en/ltr を同期する', () => {
    render(
      <LocaleProvider>
        <DirectionProbe />
      </LocaleProvider>
    )

    act(() => applyLocale('zz'))

    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.body.textContent).toBe('ltr')
  })

  it('locale を切り替えると html と Radix direction を一緒に更新する', () => {
    render(
      <LocaleProvider>
        <DirectionProbe />
      </LocaleProvider>
    )

    act(() => applyLocale('en'))

    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.body.textContent).toBe('ltr')
  })
})
