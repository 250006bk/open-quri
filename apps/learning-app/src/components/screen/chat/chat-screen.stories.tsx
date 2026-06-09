import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatScreen } from './chat-screen'
import type { ChatMessageItem } from './chat-screen'
import { AppLayout } from '@/components/layout/AppLayout'
import { mockSidebarProps } from '../_shared/mock-sidebar-data'

const meta = {
  title: 'Screen/ChatScreen',
  component: ChatScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => {
      const [sidebarOpen, setSidebarOpen] = useState(true)
      return (
        <AppLayout
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          {...mockSidebarProps}
          activeChatId="1"
        >
          <Story />
        </AppLayout>
      )
    },
  ],
} satisfies Meta<typeof ChatScreen>

export default meta
type Story = StoryObj<typeof meta>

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
    <ChatScreen
      messages={mockMessages}
      scopeLabel="第2回: Transformer アーキテクチャ"
      courses={mockSidebarProps.courses}
      activeCourseSlug="llm-2026s"
      activeLectureSlug="lecture-02"
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    />
  )
}

export const WithMessages: Story = {
  render: () => <WithMessagesStory />,
}

/** 会話中（コーススコープ） */
function CourseScopeStory() {
  const [input, setInput] = useState('')
  return (
    <ChatScreen
      messages={mockMessages}
      scopeLabel="LLM講座 2026 Spring"
      courses={mockSidebarProps.courses}
      activeCourseSlug="llm-2026s"
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    />
  )
}

export const CourseScope: Story = {
  render: () => <CourseScopeStory />,
}

/** 会話中（スコープなし — どのコース・講義にも紐づいていない） */
function NoScopeStory() {
  const [input, setInput] = useState('')
  return (
    <ChatScreen
      messages={mockMessages}
      courses={mockSidebarProps.courses}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    />
  )
}

export const NoScope: Story = {
  render: () => <NoScopeStory />,
}

/** 空状態（サジェストあり） */
function EmptyStory() {
  const [input, setInput] = useState('')
  return (
    <ChatScreen
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この講義の要点を教えて', '用語を解説して', '演習問題を出して']}
    />
  )
}

export const Empty: Story = {
  render: () => <EmptyStory />,
}

/** ストリーミング中 */
function LoadingStory() {
  const [input, setInput] = useState('')
  return (
    <ChatScreen
      messages={mockMessages.slice(0, 1)}
      isLoading
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    />
  )
}

export const Loading: Story = {
  render: () => <LoadingStory />,
}

/** エラー表示 */
function WithErrorStory() {
  const [input, setInput] = useState('')
  return (
    <ChatScreen
      messages={mockMessages.slice(0, 2)}
      error="メッセージの送信に失敗しました。もう一度お試しください。"
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    />
  )
}

export const WithError: Story = {
  render: () => <WithErrorStory />,
}
