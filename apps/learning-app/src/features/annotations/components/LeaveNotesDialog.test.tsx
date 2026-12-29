import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LeaveNotesDialog } from './LeaveNotesDialog'

function renderDialog() {
  const handlers = { onStay: vi.fn(), onLeave: vi.fn() }
  render(<LeaveNotesDialog open {...handlers} />)
  return handlers
}

describe('LeaveNotesDialog', () => {
  it('保存できていない付箋があることと、移動すると内容が失われることを表示する', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog', { name: '保存できていない付箋があります' })
    expect(dialog).toHaveTextContent('このまま移動すると、保存できていない内容は失われます。')
  })

  it('Esc では画面を移動しない', async () => {
    const user = userEvent.setup()
    const { onLeave, onStay } = renderDialog()

    await user.keyboard('{Escape}')

    expect(onStay).toHaveBeenCalledTimes(1)
    expect(onLeave).not.toHaveBeenCalled()
  })
})
