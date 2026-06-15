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

const fileOnlySources = [
  {
    title: 'ニューラルネットワークの基礎',
    excerpt: 'ニューラルネットワークは、生物の神経系を模した計算モデルです。',
    materialId: '550e8400-e29b-41d4-a716-446655440002',
    documentType: 'file' as const,
    pageNumber: 5,
  },
  {
    title: '深層学習入門 / スライド資料',
    excerpt: '多層パーセプトロンにおける誤差逆伝播法の原理を解説します。',
    materialId: '660e8400-e29b-41d4-a716-446655440003',
    documentType: 'file' as const,
    pageNumber: 12,
  },
  {
    title: '機械学習の数理',
    excerpt: '勾配降下法は、損失関数の最小化を目指す最適化手法であり…',
    materialId: '770e8400-e29b-41d4-a716-446655440004',
    documentType: 'file' as const,
  },
]

const mixedSources = [
  {
    title: '第5回講義: Transformer',
    excerpt: 'Attention機構は入力系列の各位置間の関連度を動的に計算する',
    materialId: '550e8400-e29b-41d4-a716-446655440004',
    documentType: 'file' as const,
    pageNumber: 8,
  },
  {
    title: 'Attention Is All You Need - arXiv',
    excerpt: 'We propose a new simple network architecture, the Transformer',
    materialId: '550e8400-e29b-41d4-a716-446655440014',
    documentType: 'link' as const,
    externalUrl: 'https://arxiv.org/abs/1706.03762',
  },
  {
    title: 'Transformer 解説 - Notion ノート',
    excerpt: 'Self-Attention の直感的な解説と実装例',
    materialId: '550e8400-e29b-41d4-a716-446655440024',
    documentType: 'link' as const,
    externalUrl: 'https://www.notion.so/transformer-notes',
  },
]

/**
 * FileDocument のみで構成された引用元リスト。
 * カードをクリックすると ContentPreviewDialog が開く。アイコンは FileText。
 *
 * @summary FileDocument（PDF・Notebook）の引用元カード
 */
export const FileDocumentSources: Story = {
  args: {
    sources: fileOnlySources,
  },
}

/**
 * FileDocument と LinkDocument が混在した引用元リスト。
 * FileDocument カードは FileText アイコン + button 要素（クリックでプレビュー）。
 * LinkDocument カードは ExternalLink アイコン + a 要素（クリックで別タブ表示）。
 *
 * @summary FileDocument と LinkDocument が混在する引用元リスト
 */
export const MixedDocumentTypes: Story = {
  args: {
    sources: mixedSources,
  },
}

/**
 * LinkDocument のみで構成された引用元リスト。
 * すべてのカードが ExternalLink アイコンの anchor タグで描画される。
 *
 * @summary LinkDocument のみの引用元（すべて別タブで開く）
 */
export const LinkDocumentSources: Story = {
  args: {
    sources: [
      {
        title: 'Attention Is All You Need - arXiv',
        excerpt: 'We propose a new simple network architecture, the Transformer',
        materialId: '550e8400-e29b-41d4-a716-446655440014',
        documentType: 'link' as const,
        externalUrl: 'https://arxiv.org/abs/1706.03762',
      },
      {
        title: 'Backpropagation - Notion ノート',
        excerpt: '誤差逆伝播法の直感的な解説',
        materialId: '550e8400-e29b-41d4-a716-446655440011',
        documentType: 'link' as const,
        externalUrl: 'https://www.notion.so/backpropagation-notes',
      },
    ],
  },
}

/**
 * 引用元が1件の場合。トリガーのラベルは「1件の引用元」。
 *
 * @summary 単一の引用元
 */
export const SingleSource: Story = {
  args: {
    sources: [fileOnlySources[0]],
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
 * アシスタントメッセージの中で FileDocument + LinkDocument が混在する引用元が表示される実際のコンテキスト。
 * FileDocument カードは FileText アイコン、LinkDocument カードは ExternalLink アイコン。
 *
 * @summary チャットメッセージ内での混在引用元表示
 */
export const InChatMessageWithMixedTypes: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">Attention 機構について教えて</ChatMessage>
      <ChatMessage role="assistant">
        <p>
          Attention 機構は Transformer モデルの中核をなすメカニズムです。
          入力系列の任意の位置間の関係を直接モデル化できます。
        </p>
        <CitationSources sources={mixedSources} />
      </ChatMessage>
    </div>
  ),
}
