import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ChatScreen } from './chat-screen'
import type { ChatMessageItem, ToolStep } from '@/features/chat'

const mockWriteText = vi.fn().mockResolvedValue(undefined)

Object.defineProperty(navigator, 'clipboard', {
  value: { writeText: mockWriteText },
  writable: true,
  configurable: true,
})

const mockMessages: ChatMessageItem[] = [
  { id: '1', role: 'user', content: 'ユーザーの質問' },
  { id: '2', role: 'assistant', content: '# 見出し\n\nAIの回答テキスト' },
]

describe('ChatScreen コピーボタン', () => {
  beforeEach(() => {
    mockWriteText.mockClear()
  })

  it('アシスタントメッセージにコピーボタンが表示される', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    const copyButtons = screen.getAllByRole('button', { name: 'コピー' })
    expect(copyButtons).toHaveLength(1)
  })

  it('ユーザーメッセージにはコピーボタンが表示されない', () => {
    render(
      <ChatScreen
        messages={[{ id: '1', role: 'user', content: 'テスト' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    expect(screen.queryByRole('button', { name: 'コピー' })).not.toBeInTheDocument()
  })

  it('コピーボタンクリックでMarkdownテキストがクリップボードにコピーされる', async () => {
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    const copyButton = screen.getByRole('button', { name: 'コピー' })
    fireEvent.click(copyButton)
    expect(mockWriteText).toHaveBeenCalledWith('# 見出し\n\nAIの回答テキスト')
  })

  it('複数のアシスタントメッセージそれぞれにコピーボタンが表示される', () => {
    const multiMessages: ChatMessageItem[] = [
      { id: '1', role: 'assistant', content: '回答1' },
      { id: '2', role: 'assistant', content: '回答2' },
    ]
    render(
      <ChatScreen
        messages={multiMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    const copyButtons = screen.getAllByRole('button', { name: 'コピー' })
    expect(copyButtons).toHaveLength(2)
  })

  it('ストリーミング中は最後のアシスタントメッセージにコピーボタンが表示されない', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        isLoading
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    expect(screen.queryByRole('button', { name: 'コピー' })).not.toBeInTheDocument()
  })

  it('ストリーミング中でも過去のアシスタントメッセージにはコピーボタンが表示される', () => {
    const messagesWithStreaming: ChatMessageItem[] = [
      { id: '1', role: 'assistant', content: '過去の回答' },
      { id: '2', role: 'user', content: '次の質問' },
      { id: '3', role: 'assistant', content: '生成中の回答...' },
    ]
    render(
      <ChatScreen
        messages={messagesWithStreaming}
        isLoading
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    const copyButtons = screen.getAllByRole('button', { name: 'コピー' })
    expect(copyButtons).toHaveLength(1)
  })
})

describe('ChatScreen フィードバックボタン', () => {
  it('onFeedback が指定されるとアシスタントメッセージに Good/Bad ボタンが表示される', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bad' })).toBeInTheDocument()
  })

  it('onFeedback が未指定なら Good/Bad ボタンは表示されない', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bad' })).not.toBeInTheDocument()
  })

  it('ユーザーメッセージには Good/Bad ボタンが表示されない', () => {
    render(
      <ChatScreen
        messages={[{ id: '1', role: 'user', content: 'テスト' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bad' })).not.toBeInTheDocument()
  })

  it('Good ボタンクリックで onFeedback(messageId, "good") が呼ばれる', () => {
    const onFeedback = vi.fn()
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={onFeedback}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Good' }))
    expect(onFeedback).toHaveBeenCalledWith('2', 'good')
  })

  it('Bad ボタンクリックで onFeedback(messageId, "bad") が呼ばれる', () => {
    const onFeedback = vi.fn()
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={onFeedback}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bad' }))
    expect(onFeedback).toHaveBeenCalledWith('2', 'bad')
  })

  it('既に Good が選択中の場合に Good 再押下で解除(null)される', () => {
    const onFeedback = vi.fn()
    render(
      <ChatScreen
        messages={[{ id: '2', role: 'assistant', content: '回答', feedback: 'good' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={onFeedback}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Good' }))
    expect(onFeedback).toHaveBeenCalledWith('2', null)
  })

  it('pendingFeedbackMessageIds に含まれるメッセージのボタンは disabled になる', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
        pendingFeedbackMessageIds={new Set(['2'])}
      />
    )
    expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bad' })).toBeDisabled()
  })

  it('ストリーミング中は最後のアシスタントメッセージに Good/Bad が表示されない', () => {
    render(
      <ChatScreen
        messages={mockMessages}
        isLoading
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bad' })).not.toBeInTheDocument()
  })

  it('feedback=null の場合は Good/Bad ボタンの aria-pressed がどちらも false', () => {
    render(
      <ChatScreen
        messages={[{ id: '2', role: 'assistant', content: '回答', feedback: null }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: 'Good' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Bad' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('feedback=good の場合は Good の aria-pressed=true、Bad は false', () => {
    render(
      <ChatScreen
        messages={[{ id: '2', role: 'assistant', content: '回答', feedback: 'good' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: 'Good' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bad' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('feedback=bad の場合は Bad の aria-pressed=true、Good は false', () => {
    render(
      <ChatScreen
        messages={[{ id: '2', role: 'assistant', content: '回答', feedback: 'bad' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        onFeedback={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: 'Good' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Bad' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('ChatScreen ツールステップの描画位置', () => {
  const completedToolStep: ToolStep = {
    toolCallId: 'call_1',
    toolName: 'search_materials',
    status: 'completed',
    input: { query: 'テスト' },
    output: { results: [] },
  }
  const runningToolStep: ToolStep = {
    toolCallId: 'call_2',
    toolName: 'search_materials',
    status: 'running',
  }

  it('ストリーミング中: ツールステップは最後のアシスタントメッセージ本文の前に表示される', () => {
    const messages: ChatMessageItem[] = [
      { id: '1', role: 'user', content: '質問' },
      { id: '2', role: 'assistant', content: '回答テキスト' },
    ]
    render(
      <ChatScreen
        messages={messages}
        isLoading
        streamingStatus={{ phase: 'generating', toolSteps: [completedToolStep] }}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    const toolLabel = screen.getByText('教材を検索しました')
    const answerText = screen.getByText('回答テキスト')
    // DOM 順で「教材を検索しました」が回答テキストよりも先に出現していること
    expect(
      toolLabel.compareDocumentPosition(answerText) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('ストリーミング中: アシスタントメッセージ未開始ならツールステップはユーザーメッセージの後に表示される', () => {
    const messages: ChatMessageItem[] = [{ id: '1', role: 'user', content: '質問' }]
    render(
      <ChatScreen
        messages={messages}
        isLoading
        streamingStatus={{ phase: 'tool', toolSteps: [runningToolStep] }}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    // StreamingStatus は phase==='reasoning' 専用なので tool フェーズでは null を返す。
    // 「教材を検索中...」は ToolStepCollapsible の running 表示のみが描画する。
    expect(screen.getAllByText('教材を検索中...')).toHaveLength(1)
  })

  it('復元時: traceSteps はアシスタントメッセージ本文の前に表示される', () => {
    const messages: ChatMessageItem[] = [
      { id: '1', role: 'user', content: '質問' },
      {
        id: '2',
        role: 'assistant',
        content: '回答テキスト',
        traceSteps: [
          {
            type: 'tool_call',
            toolCallId: 'call_1',
            toolName: 'search_materials',
            status: 'completed',
            input: { query: 'テスト' },
            output: { results: [] },
          },
        ],
      },
    ]
    render(
      <ChatScreen messages={messages} inputValue="" onInputChange={() => {}} onSubmit={() => {}} />
    )
    const toolLabel = screen.getByText('教材を検索しました')
    const answerText = screen.getByText('回答テキスト')
    expect(
      toolLabel.compareDocumentPosition(answerText) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})

describe('ChatScreen 空状態のカスタマイズ', () => {
  it('既定では講義向けの案内文を出す', () => {
    render(<ChatScreen messages={[]} inputValue="" onInputChange={() => {}} onSubmit={() => {}} />)

    expect(screen.getByText('講義について質問してみましょう')).toBeInTheDocument()
  })

  it('emptyPrompt を渡すと案内文を差し替える', () => {
    render(
      <ChatScreen
        messages={[]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        emptyPrompt="この教材について質問してみましょう"
      />
    )

    expect(screen.getByText('この教材について質問してみましょう')).toBeInTheDocument()
    expect(screen.queryByText('講義について質問してみましょう')).toBeNull()
  })

  it('emptyStateFooter を渡すと案内文の下に追加表示する', () => {
    render(
      <ChatScreen
        messages={[]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        emptyStateFooter={<button>最近のチャット</button>}
      />
    )

    expect(screen.getByRole('button', { name: '最近のチャット' })).toBeInTheDocument()
  })

  it('メッセージがあるときは空状態の追加表示を出さない', () => {
    render(
      <ChatScreen
        messages={[{ id: '1', role: 'user', content: '質問' }]}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        emptyPrompt="この教材について質問してみましょう"
        emptyStateFooter={<button>最近のチャット</button>}
      />
    )

    expect(screen.queryByText('この教材について質問してみましょう')).toBeNull()
    expect(screen.queryByRole('button', { name: '最近のチャット' })).toBeNull()
  })
})

describe('ChatScreen 送信ボタン', () => {
  it('アイコンだけの送信ボタンに「送信」のアクセシブルネームがある', () => {
    render(<ChatScreen messages={[]} inputValue="" onInputChange={() => {}} onSubmit={() => {}} />)

    expect(screen.getByRole('button', { name: '送信' })).toBeInTheDocument()
  })
})
describe('ChatScreen 操作エラー', () => {
  it('ダイアログを閉じるとエラー解除を通知する', () => {
    const onDismiss = vi.fn()
    render(
      <ChatScreen
        messages={mockMessages}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
        operationError={{ message: '保存できませんでした', onDismiss }}
      />
    )

    expect(screen.getByRole('dialog')).toHaveTextContent('保存できませんでした')
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})

describe('ChatScreen 進行中表示の継続性', () => {
  const completedToolStep: ToolStep = {
    toolCallId: 'call_1',
    toolName: 'search_materials',
    status: 'completed',
    input: { query: 'テスト' },
    output: { results: [] },
  }

  it('ツール実行完了〜次のイベントまでの間（phase=null）も「考え中...」を表示し続ける', () => {
    const messages: ChatMessageItem[] = [{ id: '1', role: 'user', content: '質問' }]
    render(
      <ChatScreen
        messages={messages}
        isLoading
        streamingStatus={{ phase: null, toolSteps: [completedToolStep] }}
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    expect(screen.getByText('考え中...')).toBeInTheDocument()
  })

  it('最初のトークン待ち（streamingStatus 未着手）も「考え中...」を表示する', () => {
    const messages: ChatMessageItem[] = [{ id: '1', role: 'user', content: '質問' }]
    render(
      <ChatScreen
        messages={messages}
        isLoading
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    )
    expect(screen.getByText('考え中...')).toBeInTheDocument()
  })
})
