import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { resetLocaleDirectionTestState } from '@/test/locale-direction-test-utils'
import { InstructorQuestionPopover } from './InstructorQuestionPopover'

describe('InstructorQuestionPopover のスコープ名の言語', () => {
  afterEach(() => act(() => resetLocaleDirectionTestState()))

  it.each([
    { ui: 'en', uiDir: 'ltr', label: 'Quri: مقدمة في النماذج اللغوية', lang: 'ar', dir: 'rtl' },
    { ui: 'ar', uiDir: 'rtl', label: 'Intro to LLMs', lang: 'en', dir: 'ltr' },
  ])('$ui UI でスコープ名 $lang を $dir で表示する', ({ ui, uiDir, label, lang, dir }) => {
    act(() => useLocaleStore.setState({ locale: ui }))
    render(
      <LocaleProvider>
        <InstructorQuestionPopover
          open
          onOpenChange={() => {}}
          canAskInstructor
          scopeLabel={label}
          scopeLabelLocale={lang}
          initialQuestion=""
          onSubmit={() => {}}
        />
      </LocaleProvider>
    )

    expect(document.documentElement.dir).toBe(uiDir)
    expect(screen.getByText(label)).toHaveAttribute('lang', lang)
    expect(screen.getByText(label)).toHaveAttribute('dir', dir)
  })
})
