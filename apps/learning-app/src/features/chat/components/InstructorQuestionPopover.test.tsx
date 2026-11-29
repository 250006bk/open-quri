import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { InstructorQuestionPopover } from './InstructorQuestionPopover'

function renderWithUiLocale(uiLocale: string, scopeLabel: string, scopeLabelLocale: string) {
  act(() => useLocaleStore.setState({ locale: uiLocale }))
  render(
    <LocaleProvider>
      <InstructorQuestionPopover
        open
        onOpenChange={() => {}}
        canAskInstructor
        scopeLabel={scopeLabel}
        scopeLabelLocale={scopeLabelLocale}
        initialQuestion=""
        onSubmit={() => {}}
      />
    </LocaleProvider>
  )
  return screen.getByText(scopeLabel)
}

describe('InstructorQuestionPopover のスコープ名の言語', () => {
  afterEach(() => {
    act(() => useLocaleStore.setState({ locale: 'ja' }))
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('英語 UI でもアラビア語のスコープ名を ar / RTL で表示する', () => {
    const label = renderWithUiLocale('en', 'Quri: مقدمة في النماذج اللغوية', 'ar')

    expect(document.documentElement.dir).toBe('ltr')
    expect(label).toHaveAttribute('lang', 'ar')
    expect(label).toHaveAttribute('dir', 'rtl')
  })

  it('アラビア語 UI で英語へフォールバックしたスコープ名を en / LTR で表示する', () => {
    const label = renderWithUiLocale('ar', 'Intro to LLMs', 'en')

    expect(document.documentElement.dir).toBe('rtl')
    expect(label).toHaveAttribute('lang', 'en')
    expect(label).toHaveAttribute('dir', 'ltr')
  })
})
