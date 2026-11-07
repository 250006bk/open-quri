import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { EditableChatList } from './editable-chat-list'
import { applyLocale } from '@/lib/i18n'

describe('EditableChatList', () => {
  beforeEach(() => applyLocale('ja'))

  it('locale 切替後もタイトル編集 draft を保持する', async () => {
    const user = userEvent.setup()
    render(
      <EditableChatList
        chats={[{ id: 'chat-1', title: 'Original title' }]}
        onRenameChat={() => {}}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Original titleのその他の操作' }))
    await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'Unsaved title draft')

    act(() => applyLocale('en'))

    expect(screen.getByRole('textbox')).toHaveValue('Unsaved title draft')
  })
})
