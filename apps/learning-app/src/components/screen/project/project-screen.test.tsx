import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ProjectScreen } from './project-screen'

const chats = [{ id: 'chat-1', title: '短歌の音数を数えるには' }]
const base = {
  title: '短歌の生成',
  goal: '短歌を 10 首作る',
  description: '## 学習の背景\n\n- 線形代数は履修済み',
  chats,
}

describe('ProjectScreen', () => {
  it('プロジェクトの内容を出し、説明は Markdown として描き、選んだチャットを通知する', async () => {
    const onChatClick = vi.fn()
    render(<ProjectScreen {...base} onChatClick={onChatClick} />)

    expect(screen.getByRole('heading', { name: '短歌の生成' })).toBeInTheDocument()
    expect(screen.getByText('短歌を 10 首作る')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '学習の背景' })).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('線形代数は履修済み')
    await userEvent.click(screen.getByRole('button', { name: chats[0].title }))

    expect(onChatClick).toHaveBeenCalledWith(chats[0])
  })

  it('ゴールが決まっていなければ、決め方を示す', () => {
    render(<ProjectScreen {...base} goal={null} />)

    expect(
      screen.getByText('まだ決まっていません。チャットで伝えると、ここに出ます。')
    ).toBeInTheDocument()
  })

  it('説明がなければ、見出しも出さない', () => {
    render(<ProjectScreen {...base} description={null} />)

    expect(screen.queryByRole('heading', { name: '説明' })).not.toBeInTheDocument()
  })

  it('説明の中の、外の画像は読み込まない', () => {
    render(<ProjectScreen {...base} description="![図](https://example.com/a.png)" />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('図')).toBeInTheDocument()
  })

  it('入力した質問を通知し、空白だけなら通知しない', async () => {
    const onSubmit = vi.fn()
    render(<ProjectScreen {...base} onSubmit={onSubmit} />)
    const input = screen.getByRole('textbox')

    await userEvent.type(input, '  {Enter}')
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.clear(input)
    await userEvent.type(input, '教材を作って{Enter}')
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('教材を作って')
  })

  it('始めている間は送れない', () => {
    render(<ProjectScreen {...base} starting />)

    expect(screen.getByRole('button', { name: '送信' })).toBeDisabled()
  })

  it.each([
    ['failed', 'チャットを始められませんでした。'],
    ['too_long', '質問は10,000文字までです。'],
  ] as const)('始められなかったら、理由を出す: %s', (startError, message) => {
    render(<ProjectScreen {...base} startError={startError} />)

    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })
})
