import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MaterialScreen } from './material-screen'
import type { ChatMessageItem } from './material-screen'

const meta = {
  title: 'Screen/MaterialScreen',
  component: MaterialScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof MaterialScreen>

export default meta
type Story = StoryObj<typeof meta>

const mockMessages: ChatMessageItem[] = [
  {
    id: '1',
    role: 'user',
    content: 'この教材の Attention 機構について質問があります',
  },
  {
    id: '2',
    role: 'assistant',
    content: `はい、Attention機構についてお答えします。

Attentionは入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。

## ポイント

- **Query**: 何を探しているか
- **Key**: 何が提供できるか
- **Value**: 実際に渡す情報

何について詳しく知りたいですか？`,
  },
]

function PdfPlaceholder() {
  return (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <div className="text-center">
        <div className="mb-2 text-4xl">📄</div>
        <p>PDF ビューア領域</p>
        <p className="mt-1 text-xs">attention_mechanism.pdf</p>
      </div>
    </div>
  )
}

/** チャットパネル付き教材閲覧（ページ送りあり） */
function WithChatPanelStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  const [page, setPage] = useState(3)
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={page}
      totalPages={12}
      onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
      onNextPage={() => setPage((p) => Math.min(12, p + 1))}
      onDownload={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この図を解説して', 'この数式の意味は？', '要約して']}
      onNewChat={() => {}}
      chats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
      ]}
      allChats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
        { id: '3', title: 'Self-Attentionの直感的理解' },
        { id: '4', title: 'Multi-Head Attentionとは' },
      ]}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const WithChatPanel: Story = {
  render: () => <WithChatPanelStory />,
}

/** チャットパネル閉じた状態 */
function PanelClosedStory() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={1}
      totalPages={12}
      onPrevPage={() => {}}
      onNextPage={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この図を解説して', 'この数式の意味は？']}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const PanelClosed: Story = {
  render: () => <PanelClosedStory />,
}

/** 空のチャット（サジェスト表示） */
function EmptyChatStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第2回: Transformer アーキテクチャ / lecture_slides.pdf"
      onClose={() => {}}
      currentPage={1}
      totalPages={42}
      onPrevPage={() => {}}
      onNextPage={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この講義を要約して', '重要なポイントは？', '演習問題を出して']}
      onNewChat={() => {}}
      chats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
      ]}
      allChats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
        { id: '3', title: 'Self-Attentionの直感的理解' },
        { id: '4', title: 'Multi-Head Attentionとは' },
      ]}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const EmptyChat: Story = {
  render: () => <EmptyChatStory />,
}

/** ストリーミング中 */
function LoadingStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={5}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages.slice(0, 1)}
      isLoading
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const Loading: Story = {
  render: () => <LoadingStory />,
}

/** エラー表示 */
function WithErrorStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={3}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages}
      error="メッセージの送信に失敗しました。もう一度お試しください。"
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const WithError: Story = {
  render: () => <WithErrorStory />,
}

/** ページ送りなし（外部リンク等） */
function NoPaginationStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="Attention Is All You Need"
      onClose={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <p>外部コンテンツ埋め込み領域</p>
      </div>
    </MaterialScreen>
  )
}

export const NoPagination: Story = {
  render: () => <NoPaginationStory />,
}

/**
 * モバイル幅（iPhone SE）での教材閲覧。<lg ではチャットパネルが全高の overlay（Radix モーダル）
 * として表示され、背後の教材ビューアはスクロールロックされる。教材ビューアと操作バーが
 * iPhone 幅に収まること、入力フッターが下端 safe-area で隠れないことの確認用。
 *
 * 注: iOS 固有の dvh / safe-area / 仮想キーボードは Chromium では再現しないため、
 * 本 story は「幅・崩れ」の確認用。実挙動は iOS Simulator で確認する。
 *
 * @summary <lg でチャットパネルが overlay 化する挙動の確認用（iPhone 幅）
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <WithChatPanelStory />,
}
