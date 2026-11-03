import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ChatPromptComposer } from './chat-prompt-composer'
import { createChatPromptComposerProps } from './chat-prompt-composer-props'

describe('ChatPromptComposer', () => {
  it('画面の任意プロパティから入力UIの既定値を補完する', () => {
    const props = createChatPromptComposerProps({}, '質問を入力', '送信')

    expect(props.placeholder).toBe('質問を入力')
    expect(props.submitLabel).toBe('送信')
    expect(props.promptSuggestions).toEqual([])
    expect(props.attachedContexts).toEqual([])
    expect(props.availableContexts).toEqual([])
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
