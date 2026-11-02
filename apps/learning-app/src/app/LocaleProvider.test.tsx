import { beforeEach, describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import { useDirection } from '@radix-ui/react-direction'

import { applyLocale } from '@/lib/i18n'
import { LocaleDirectionTestProviders } from '@/test/locale-direction-test-providers'
import { resetLocaleDirectionTestState } from '@/test/locale-direction-test-utils'

function DirectionProbe() {
  return <span>{useDirection()}</span>
}

function renderDirectionProbe() {
  return render(
    <LocaleDirectionTestProviders>
      <DirectionProbe />
    </LocaleDirectionTestProviders>
  )
}

describe('LocaleProvider', () => {
  beforeEach(() => {
    resetLocaleDirectionTestState()
  })

  it.each([
    ['ar', '表示辞書のない locale'],
    ['zz', '言語マスタにない locale'],
  ])('%s (%s) は en/ltr を同期する', (locale) => {
    renderDirectionProbe()

    act(() => applyLocale(locale))

    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.body.textContent).toBe('ltr')
  })

  it('locale を切り替えると html と Radix direction を一緒に更新する', () => {
    renderDirectionProbe()

    act(() => applyLocale('en'))

    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.body.textContent).toBe('ltr')
  })
})
