import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ChatPromptComposer } from './chat-prompt-composer'

describe('ChatPromptComposer', () => {
  it('省略可能な候補・コンテキストを省いても入力欄を表示する', () => {
    render(<ChatPromptComposer placeholder="質問を入力" submitLabel="送信" />)

    expect(screen.getByPlaceholderText('質問を入力')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '送信' })).toBeInTheDocument()
  })

  it('サジェスト選択と入力送信を親へ通知する', async () => {
    const user = userEvent.setup()
    const onPromptSuggestionClick = vi.fn()
    const onSubmit = vi.fn()

    render(
      <ChatPromptComposer
        placeholder="質問を入力"
        submitLabel="送信"
        promptSuggestions={['講義の概要を教えて']}
        attachedContexts={[]}
        availableContexts={[]}
        onPromptSuggestionClick={onPromptSuggestionClick}
        onSubmit={onSubmit}
      />
    )

    await user.click(screen.getByRole('button', { name: '講義の概要を教えて' }))
    expect(onPromptSuggestionClick).toHaveBeenCalledWith('講義の概要を教えて')

    await user.type(screen.getByPlaceholderText('質問を入力'), 'Attentionについて')
    await user.click(screen.getByRole('button', { name: '送信' }))
    expect(onSubmit).toHaveBeenCalledWith('Attentionについて')
  })
})
