import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useLocaleStore } from '@/stores/localeStore'
import { InstructorQuestionCoachmark } from './InstructorQuestionCoachmark'

describe('InstructorQuestionCoachmark', () => {
  afterEach(() => {
    useLocaleStore.getState().setLocale('ja')
  })

  it('英語表示で本文と閉じる操作を伝える', () => {
    useLocaleStore.getState().setLocale('en')
    const onDismiss = vi.fn()

    render(<InstructorQuestionCoachmark onDismiss={onDismiss} />)

    expect(screen.getByText('Stuck on something? Ask your instructor')).toBeInTheDocument()
    expect(
      screen.getByText('You can send a question about this answer straight to your instructor.')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss this tip' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
