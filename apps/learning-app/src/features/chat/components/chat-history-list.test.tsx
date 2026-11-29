import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChatHistoryList } from './chat-history-list'

const chats = [
  { id: 'c1', title: 'Attention機構の直感的な理解' },
  { id: 'c2', title: 'バッチ正規化の効果について' },
]

async function startRenaming(user: ReturnType<typeof userEvent.setup>, index = 0) {
  await user.click(screen.getByRole('button', { name: `${chats[index].title}のその他の操作` }))
  await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
  return screen.getByRole('textbox', { name: `${chats[index].title}の名前を変更` })
}

describe('ChatHistoryList', () => {
  it('名前を変更できないときは操作メニューを出さない', () => {
    render(<ChatHistoryList heading="最近のチャット" chats={chats} />)

    expect(screen.queryByRole('button', { name: /その他の操作/ })).not.toBeInTheDocument()
  })

  it('Enter で確定すると新しい名前で通知する', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '注意機構のメモ{Enter}')

    expect(onRenameChat).toHaveBeenCalledWith(chats[0], '注意機構のメモ')
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: `${chats[0].title}の名前を変更` })
      ).not.toBeInTheDocument()
    )
  })

  it('IME変換確定中のEnterでは保存しない', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229, isComposing: true })

    expect(onRenameChat).not.toHaveBeenCalled()
    expect(input).toBeInTheDocument()
  })

  it('編集開始時に既存タイトル全体を選択する', async () => {
    const user = userEvent.setup()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    const input = (await startRenaming(user)) as HTMLInputElement

    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(chats[0].title.length)
  })

  it('矢印キーで全選択だけを解除して編集を続ける', async () => {
    const user = userEvent.setup()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    const input = (await startRenaming(user)) as HTMLInputElement
    await user.keyboard('{ArrowRight}')

    expect(input).toHaveFocus()
    expect(input.selectionStart).toBe(chats[0].title.length)
    expect(input.selectionEnd).toBe(chats[0].title.length)
    expect(input).toBeInTheDocument()
  })

  it('フォーカスアウトで確定する', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, 'フォーカスで確定')
    await user.click(screen.getByText('最近のチャット'))

    await waitFor(() => expect(onRenameChat).toHaveBeenCalledWith(chats[0], 'フォーカスで確定'))
  })

  it('前後の空白を落として確定する', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '  余白つき  {Enter}')

    expect(onRenameChat).toHaveBeenCalledWith(chats[0], '余白つき')
  })

  it('Esc で取り消すと元の名前のまま通知しない', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '書きかけ{Escape}')

    expect(onRenameChat).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: chats[0].title })).toBeInTheDocument()
  })

  it.each([
    ['空文字', ''],
    ['空白のみ', '   '],
  ])('%s では通知せず表示に戻す', async (_label, value) => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    if (value) await user.type(input, value)
    await user.type(input, '{Enter}')

    expect(onRenameChat).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: chats[0].title })).toBeInTheDocument()
  })

  it('名前を変えずに確定したときは通知しない', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.type(input, '{Enter}')

    expect(onRenameChat).not.toHaveBeenCalled()
  })

  it('上限を超える長さは入力できない', async () => {
    const user = userEvent.setup()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, 'あ'.repeat(120))

    expect(input).toHaveValue('あ'.repeat(100))
  })

  it('絵文字もAPI契約と同じUnicode文字数で100文字まで入力できる', async () => {
    const user = userEvent.setup()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    const input = await startRenaming(user)
    fireEvent.change(input, { target: { value: '😀'.repeat(101) } })

    expect(input).toHaveValue('😀'.repeat(100))
  })

  it('保存に失敗したら入力内容を保ったまま編集を続けられる', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn().mockRejectedValue(new Error('failed'))
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '新しい名前{Enter}')

    await waitFor(() => expect(onRenameChat).toHaveBeenCalled())
    const dialog = await screen.findByRole('dialog', { name: '操作を完了できませんでした' })
    expect(within(dialog).getByText('スレッド名を変更できませんでした。')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '閉じる' }))
    expect(screen.getByRole('textbox', { name: `${chats[0].title}の名前を変更` })).toHaveValue(
      '新しい名前'
    )
  })

  it('保存中のEscとblurで送信を重ねず、保存完了まで編集を閉じない', async () => {
    const user = userEvent.setup()
    let resolveSave!: () => void
    const onRenameChat = vi.fn(() => new Promise<void>((resolve) => (resolveSave = resolve)))
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '保存中の名前{Enter}')
    fireEvent.blur(input)
    await user.keyboard('{Escape}')

    expect(onRenameChat).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('textbox', { name: `${chats[0].title}の名前を変更` })).toHaveAttribute(
      'aria-busy',
      'true'
    )

    resolveSave()
    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: `${chats[0].title}の名前を変更` })
      ).not.toBeInTheDocument()
    )
  })

  it('保存中は別の履歴の編集を始められない', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn(() => new Promise<void>(() => {}))
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={onRenameChat} />)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '保存中の名前{Enter}')

    expect(screen.queryByRole('button', { name: /その他の操作/ })).not.toBeInTheDocument()
  })

  it('履歴ごとの操作対象を読み上げ名で識別できる', () => {
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    expect(
      screen.getByRole('button', { name: `${chats[0].title}のその他の操作` })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: `${chats[1].title}のその他の操作` })
    ).toBeInTheDocument()
  })

  it('Escで取り消した後は同じ履歴のボタンへフォーカスを戻す', async () => {
    const user = userEvent.setup()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onRenameChat={vi.fn()} />)

    const input = await startRenaming(user)
    await user.type(input, '{Escape}')

    const titleButton = screen.getByRole('button', { name: chats[0].title })
    await waitFor(() => expect(titleButton).toHaveFocus())
  })

  it('編集していない行はクリックでチャットを開ける', async () => {
    const user = userEvent.setup()
    const onChatClick = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onChatClick={onChatClick} />)

    await user.click(screen.getByRole('button', { name: chats[1].title }))

    expect(onChatClick).toHaveBeenCalledWith(chats[1])
  })

  it('履歴行のアイコンをクリックしてもチャットを開ける', async () => {
    const user = userEvent.setup()
    const onChatClick = vi.fn()
    render(<ChatHistoryList heading="最近のチャット" chats={chats} onChatClick={onChatClick} />)

    const titleButton = screen.getByRole('button', { name: chats[0].title })
    const icon = titleButton.querySelector('svg')
    expect(icon).not.toBeNull()
    await user.click(icon!)

    expect(onChatClick).toHaveBeenCalledWith(chats[0])
  })
})
