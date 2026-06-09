import type { Meta, StoryObj } from '@storybook/react-vite'
import { CitationSources } from '@/components/ui/citation-sources'
import { ChatMessage } from '@/components/ui/chat-message'

const meta = {
  title: 'UI/CitationSources',
  component: CitationSources,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CitationSources>

export default meta
type Story = StoryObj<typeof meta>

const mockSources = [
  {
    title: 'ニューラルネットワークの基礎',
    excerpt: 'ニューラルネットワークは、生物の神経系を模した計算モデルです。',
    materialId: '550e8400-e29b-41d4-a716-446655440002',
    pageNumber: 5,
  },
  {
    title: '深層学習入門 / スライド資料',
    excerpt: '多層パーセプトロンにおける誤差逆伝播法の原理を解説します。',
    materialId: '660e8400-e29b-41d4-a716-446655440003',
    pageNumber: 12,
  },
  {
    title: '機械学習の数理',
    excerpt: '勾配降下法は、損失関数の最小化を目指す最適化手法であり…',
    materialId: '770e8400-e29b-41d4-a716-446655440004',
  },
]

/**
 * 引用元が複数件ある場合の表示。
 * トリガーをクリックすると引用元カードが展開される。
 *
 * @summary 複数の引用元を折りたたみ表示
 */
export const Default: Story = {
  args: {
    sources: mockSources,
  },
}

/**
 * 引用元が1件の場合。トリガーのラベルは「1件の引用元」。
 *
 * @summary 単一の引用元
 */
export const SingleSource: Story = {
  args: {
    sources: [mockSources[0]],
  },
}

/**
 * 引用元が空の場合は何も表示しない。
 *
 * @summary 引用元なし（非表示）
 */
export const NoSources: Story = {
  args: {
    sources: [],
  },
}

/**
 * アシスタントメッセージの中で引用元が表示される実際のコンテキスト。
 *
 * @summary チャットメッセージ内での引用元表示
 */
export const InChatMessage: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">逆伝播法について教えて</ChatMessage>
      <ChatMessage role="assistant">
        <p>
          逆伝播法（Backpropagation）は、ニューラルネットワークの学習において最も重要なアルゴリズムの一つです。
          出力層から入力層に向かって誤差を伝播させ、各重みの勾配を効率的に計算します。
        </p>
        <CitationSources sources={mockSources} />
      </ChatMessage>
    </div>
  ),
}
