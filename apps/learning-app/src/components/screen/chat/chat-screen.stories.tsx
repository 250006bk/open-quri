import { useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { ChatScreen } from './chat-screen'
import type {
  ChatInstructorQuestionConfig,
  ChatMessageItem,
  InstructorQuestionDetailItem,
} from '@/features/chat'
import { AppLayout, type SidebarInstructorQuestion } from '@/components/layout/AppLayout'
import { mockSidebarProps } from '../_shared/mock-sidebar-data'

const meta = {
  title: 'Screen/ChatScreen',
  component: ChatScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ChatScreen>

export default meta
type Story = StoryObj<typeof meta>

/**
 * 全 story 共通の AppLayout ラッパ。講師への質問の story ではサイドメニューの
 * 「講師への質問」一覧も連動させるため、decorator ではなくハーネス側で組む。
 */
function ChatLayout({
  children,
  instructorQuestions,
  activeInstructorQuestionId,
  onInstructorQuestionClick,
}: {
  children: ReactNode
  instructorQuestions?: SidebarInstructorQuestion[]
  activeInstructorQuestionId?: string
  onInstructorQuestionClick?: (id: string) => void
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  return (
    <AppLayout
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      {...mockSidebarProps}
      activeChatId="1"
      instructorQuestions={instructorQuestions}
      activeInstructorQuestionId={activeInstructorQuestionId}
      onInstructorQuestionClick={onInstructorQuestionClick}
    >
      {children}
    </AppLayout>
  )
}

/**
 * 全 story 共通の「講師にも質問する」設定（送信可）。どの story でも AI 回答下の
 * アイコンボタンから Popover を開き、送信 → 確認ビューまで試せる。
 * ボタンが押せない状態（スコープ未設定 / 回答待ち）のバリエーションは
 * screen ではなく UI/ChatMessage 側の story で表現する。
 */
function useAskInstructor(scopeLabel?: string): ChatInstructorQuestionConfig {
  const [openId, setOpenId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  return {
    canAskInstructor: true,
    scopeLabel,
    openForMessageId: openId,
    isSubmitting: submitting,
    submitted,
    onOpenChange: (id, open) => {
      setOpenId(open ? id : null)
      if (!open) setSubmitted(false)
    },
    onSubmit: () => {
      // ストーリー上は送信成功をシミュレートする（少し待ってから確認ビューへ）。
      setSubmitting(true)
      window.setTimeout(() => {
        setSubmitting(false)
        setSubmitted(true)
      }, 600)
    },
  }
}

const mockMessages: ChatMessageItem[] = [
  {
    id: '1',
    role: 'user',
    content: 'Attention機構について教えてください',
  },
  {
    id: '2',
    role: 'assistant',
    content: `Attention機構は、入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。

## 基本的な仕組み

Attention機構では、**Query（Q）**、**Key（K）**、**Value（V）** の3つの行列を使います。

1. **Query**: 「何を探しているか」を表す
2. **Key**: 「何が提供できるか」を表す
3. **Value**: 「実際に渡す情報」を表す

## 計算手順

\`\`\`
Attention(Q, K, V) = softmax(QK^T / √d_k) V
\`\`\`

QとKの内積でスコアを計算し、softmaxで正規化した後、Vに重みとして適用します。`,
    citations: [
      {
        title: 'Transformer アーキテクチャ解説',
        excerpt: 'Attention機構は、入力系列の各位置間の関連度を動的に計算する仕組みである。',
        materialId: '550e8400-e29b-41d4-a716-446655440002',
        pageNumber: 8,
      },
      {
        title: '深層学習の基礎 / スライド資料',
        excerpt: 'Query, Key, Value の3つのベクトルを用いてスケーリング内積注意を計算する。',
        materialId: '660e8400-e29b-41d4-a716-446655440003',
        pageNumber: 15,
      },
    ],
  },
  {
    id: '3',
    role: 'user',
    content: 'Self-Attentionとの違いは何ですか？',
  },
  {
    id: '4',
    role: 'assistant',
    content: `Self-Attentionは、Attention機構の一種で、**同じシーケンス内**の要素間で注意を計算する点が特徴です。

通常のAttention（Cross-Attention）では、QとK/Vが異なるシーケンスから来ますが、Self-Attentionでは**すべて同じ入力**から生成されます。

| | Self-Attention | Cross-Attention |
|---|---|---|
| Q の出所 | 入力自身 | 別のシーケンス |
| K/V の出所 | 入力自身 | 別のシーケンス |
| 用途 | エンコーダ内 | デコーダ（エンコーダ出力を参照） |

Transformerでは、エンコーダ層でSelf-Attentionを使い、デコーダ層ではSelf-AttentionとCross-Attentionの両方を使います。`,
  },
]

/** 会話中（講義スコープ） */
function WithMessagesStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages}
        scopeLabel="第2回: Transformer アーキテクチャ"
        courses={mockSidebarProps.courses}
        activeCourseSlug="llm-2026s"
        activeLectureSlug="lecture-02"
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor('LLM講座 2026 Spring / 第2回')}
      />
    </ChatLayout>
  )
}

export const WithMessages: Story = {
  render: () => <WithMessagesStory />,
}

/** 会話中（コーススコープ） */
function CourseScopeStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages}
        scopeLabel="LLM講座 2026 Spring"
        courses={mockSidebarProps.courses}
        activeCourseSlug="llm-2026s"
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor('LLM講座 2026 Spring')}
      />
    </ChatLayout>
  )
}

export const CourseScope: Story = {
  render: () => <CourseScopeStory />,
}

/** 会話中（スコープなし — どのコース・講義にも紐づいていない） */
function NoScopeStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages}
        courses={mockSidebarProps.courses}
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor()}
      />
    </ChatLayout>
  )
}

export const NoScope: Story = {
  render: () => <NoScopeStory />,
}

/** 空状態（サジェストあり） */
function EmptyStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={[]}
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        suggestions={['この講義の要点を教えて', '用語を解説して', '演習問題を出して']}
        instructorQuestion={useAskInstructor()}
      />
    </ChatLayout>
  )
}

export const Empty: Story = {
  render: () => <EmptyStory />,
}

/** ストリーミング中 */
function LoadingStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages.slice(0, 1)}
        isLoading
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor()}
      />
    </ChatLayout>
  )
}

export const Loading: Story = {
  render: () => <LoadingStory />,
}

/** エラー表示 */
function WithErrorStory() {
  const [input, setInput] = useState('')
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages.slice(0, 2)}
        error="メッセージの送信に失敗しました。もう一度お試しください。"
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor('LLM講座 2026 Spring')}
      />
    </ChatLayout>
  )
}

export const WithError: Story = {
  render: () => <WithErrorStory />,
}

function WithOperationErrorStory() {
  const [open, setOpen] = useState(true)
  return (
    <ChatLayout>
      <ChatScreen
        messages={mockMessages.slice(0, 2)}
        operationError={
          open
            ? {
                message: 'フィードバックを保存できませんでした。',
                onDismiss: () => setOpen(false),
              }
            : null
        }
        inputValue=""
        onInputChange={() => {}}
        onSubmit={() => {}}
      />
    </ChatLayout>
  )
}

export const WithOperationError: Story = {
  render: () => <WithOperationErrorStory />,
  play: async () => {
    const body = within(document.body)
    const dialog = body.getByRole('dialog')
    await expect(dialog).toHaveTextContent('フィードバックを保存できませんでした。')
    await userEvent.click(within(dialog).getByRole('button', { name: '閉じる' }))
    await expect(body.queryByRole('dialog')).not.toBeInTheDocument()
  },
}

// --- 講師への質問 ---

const QUESTION_TEXT = 'Attention機構について教えてください'

const sentStatusRow: ChatMessageItem = {
  id: 'iq-sent',
  role: 'instructor_question_status',
  instructorQuestionStatus: 'sent',
  instructorQuestionId: 'iq-1',
  content: '',
}

const answeredStatusRow: ChatMessageItem = {
  id: 'iq-answered',
  role: 'instructor_question_status',
  instructorQuestionStatus: 'answered',
  instructorQuestionId: 'iq-1',
  content: '',
}

/**
 * 講師に質問を送ったあと、回答を待っている状態。タイムラインに「講師に質問を送りました」の
 * ステータス行が出て、サイドメニューの「講師への質問」一覧にも回答待ちとして出る。
 * ステータス行・一覧のどちらをクリックしても、右の詳細パネルに質問文と「回答待ち」が出る。
 *
 * @summary 回答待ちの質問がタイムラインとサイドメニューの両方に出る
 */
function InstructorQuestionWaitingStory() {
  const [input, setInput] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)

  const detail: InstructorQuestionDetailItem = {
    id: 'iq-1',
    status: 'open',
    scopeLabel: 'LLM講座 2026 Spring / 第3回',
    question: QUESTION_TEXT,
  }
  const sidebarQuestions: SidebarInstructorQuestion[] = [
    { id: 'iq-1', question: QUESTION_TEXT, status: 'open' },
  ]

  return (
    <ChatLayout
      instructorQuestions={sidebarQuestions}
      activeInstructorQuestionId={panelOpen ? 'iq-1' : undefined}
      onInstructorQuestionClick={() => setPanelOpen(true)}
    >
      <ChatScreen
        messages={[...mockMessages, sentStatusRow]}
        scopeLabel="LLM講座 2026 Spring"
        courses={mockSidebarProps.courses}
        activeCourseSlug="llm-2026s"
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor('LLM講座 2026 Spring / 第3回')}
        instructorQuestionDetail={{
          open: panelOpen,
          onOpenChange: setPanelOpen,
          detail,
          onOpen: () => setPanelOpen(true),
        }}
      />
    </ChatLayout>
  )
}

export const InstructorQuestionWaiting: Story = {
  render: () => <InstructorQuestionWaitingStory />,
}

/**
 * 講師から回答が届いた状態。タイムラインに「講師から回答が届きました」のステータス行が出て、
 * サイドメニューの「講師への質問」一覧には未読ドット付きで出る。ステータス行・一覧の
 * どちらかから詳細パネルを開いて回答を確認すると、未読ドットが消える。
 *
 * @summary 新着回答の未読ドットと、開いて既読になる流れ
 */
function InstructorQuestionAnsweredStory() {
  const [input, setInput] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [unread, setUnread] = useState(true)

  const openPanel = () => {
    setPanelOpen(true)
    // 回答を表示した時点で既読化する（実装では POST /v1/instructor-questions/{id}/read）。
    setUnread(false)
  }

  const detail: InstructorQuestionDetailItem = {
    id: 'iq-1',
    status: 'answered',
    scopeLabel: 'LLM講座 2026 Spring / 第3回',
    question: QUESTION_TEXT,
    answer: `良い質問ですね。AI の説明に補足します。

QK^T を √d_k で割るのは、次元 d_k が大きいほど内積の分散が大きくなり、softmax が極端に尖って勾配が消えやすくなるためです。スケーリングで分散を 1 程度に保ち、学習を安定させています。

講義スライド p.12 の数値例も併せて確認してみてください。`,
  }
  const sidebarQuestions: SidebarInstructorQuestion[] = [
    { id: 'iq-1', question: QUESTION_TEXT, status: 'answered', unread },
  ]

  return (
    <ChatLayout
      instructorQuestions={sidebarQuestions}
      activeInstructorQuestionId={panelOpen ? 'iq-1' : undefined}
      onInstructorQuestionClick={openPanel}
    >
      <ChatScreen
        messages={[...mockMessages, sentStatusRow, answeredStatusRow]}
        scopeLabel="LLM講座 2026 Spring"
        courses={mockSidebarProps.courses}
        activeCourseSlug="llm-2026s"
        inputValue={input}
        onInputChange={setInput}
        onSubmit={() => setInput('')}
        instructorQuestion={useAskInstructor('LLM講座 2026 Spring / 第3回')}
        instructorQuestionDetail={{
          open: panelOpen,
          onOpenChange: setPanelOpen,
          detail,
          onOpen: openPanel,
        }}
      />
    </ChatLayout>
  )
}

export const InstructorQuestionAnswered: Story = {
  render: () => <InstructorQuestionAnsweredStory />,
}
