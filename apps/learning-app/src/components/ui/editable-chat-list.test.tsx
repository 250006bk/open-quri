import { act, render, screen, within } from '@testing-library/react'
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

    expect(screen.getByText('Original title').closest('bdi')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('Original title').closest('bdi')).toHaveAttribute('lang', '')
    await user.click(screen.getByRole('button', { name: 'Original titleのその他の操作' }))
    await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
    const input = screen.getByRole('textbox')
    expect(input).toHaveAttribute('dir', 'auto')
    expect(input).toHaveAttribute('lang', '')
    await user.clear(input)
    await user.type(input, 'Unsaved title draft')

    act(() => applyLocale('en'))

    expect(screen.getByRole('textbox')).toHaveValue('Unsaved title draft')
  })

  it('rename 保存失敗時に混在言語の draft を保持する', async () => {
    const user = userEvent.setup()
    render(
      <EditableChatList
        chats={[{ id: 'chat-1', title: 'Original title' }]}
        onRenameChat={() => Promise.reject(new Error('保存失敗'))}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Original titleのその他の操作' }))
    await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'سؤال English (42)')
    await user.keyboard('{Enter}')

    const errorDialog = await screen.findByRole('dialog')
    expect(errorDialog).toHaveTextContent('スレッド名を変更できませんでした')
    await user.click(within(errorDialog).getByRole('button', { name: '閉じる' }))
    expect(screen.getByRole('textbox')).toHaveValue('سؤال English (42)')
    expect(screen.getByRole('textbox')).toHaveAttribute('dir', 'auto')
  })
})
