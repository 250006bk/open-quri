import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CourseScreen } from './course-screen'
import type {
  ChatHistoryItem,
  CourseMaterialItem,
  CourseLectureItem,
  ContentPreview,
} from './course-screen'
import { AppLayout } from '@/components/layout/AppLayout'
import { mockSidebarProps } from '../_shared/mock-sidebar-data'
import { FileText } from 'lucide-react'

const meta = {
  title: 'Screen/CourseScreen',
  component: CourseScreen,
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
          activeCourseSlug="llm-2026s"
        >
          <Story />
        </AppLayout>
      )
    },
  ],
} satisfies Meta<typeof CourseScreen>

export default meta
type Story = StoryObj<typeof meta>

const mockLectures: CourseLectureItem[] = [
  {
    slug: 'lecture-01',
    title: '第1回 大規模言語モデルの基礎',
    scheduledAt: '2026-04-08T10:00:00+09:00',
  },
  {
    slug: 'lecture-02',
    title: '第2回 Transformer アーキテクチャ',
    scheduledAt: '2026-04-15T10:00:00+09:00',
  },
  {
    slug: 'lecture-03',
    title: '第3回 ファインチューニングと RLHF',
    scheduledAt: '2026-04-22T10:00:00+09:00',
  },
  {
    slug: 'lecture-04',
    title: '第4回 プロンプトエンジニアリング',
    scheduledAt: '2026-05-06T10:00:00+09:00',
  },
  { slug: 'lecture-05', title: '第5回 RAG と応用' },
]

const mockChats: ChatHistoryItem[] = [
  { id: '2', title: 'Attention機構の直感的な理解' },
  { id: '3', title: 'バッチ正規化の効果について' },
]

const mockMaterials: CourseMaterialItem[] = [
  {
    id: 'cmat-1',
    title: 'コースシラバス',
    documentType: 'file',
    description: 'PDF · 3ページ',
    externalUrl: null,
    googleDriveFileId: null,
    isChatReferenceable: true,
  },
  {
    id: 'cmat-2',
    title: '参考文献リスト',
    documentType: 'link',
    description: '外部リンク',
    externalUrl: 'https://example.com/references',
    googleDriveFileId: null,
    isChatReferenceable: true,
  },
  {
    id: 'cmat-3',
    title: '環境構築ガイド',
    documentType: 'file',
    description: 'PDF · 8ページ',
    externalUrl: null,
    googleDriveFileId: null,
    isChatReferenceable: true,
  },
]

const mockMaterialsWithSkipped: CourseMaterialItem[] = [
  ...mockMaterials,
  {
    id: 'cmat-4',
    title: '関連 YouTube 動画',
    documentType: 'link',
    description: '外部リンク',
    externalUrl: 'https://www.youtube.com/watch?v=example',
    googleDriveFileId: null,
    isChatReferenceable: false,
  },
]

function mockPreview(mat: CourseMaterialItem): ContentPreview {
  return {
    title: mat.title,
    description: mat.documentType === 'link' ? '外部リンク' : 'PDF · 3ページ',
    openAction: mat.documentType === 'link' ? 'external' : 'fullscreen',
    preview: (
      <div className="flex h-48 items-center justify-center text-muted-foreground">
        <FileText className="mr-2 size-5" />
        {mat.title} プレビュー
      </div>
    ),
  }
}

function InteractiveCourseScreen(props: React.ComponentProps<typeof CourseScreen>) {
  const [preview, setPreview] = useState<ContentPreview | null>(null)
  return (
    <CourseScreen
      {...props}
      previewContent={preview}
      onMaterialClick={(mat) => setPreview(mockPreview(mat))}
      onClosePreview={() => setPreview(null)}
      onAddToContext={() => setPreview(null)}
      onOpen={() => setPreview(null)}
    />
  )
}

const mockPromptSuggestions = [
  'このコースの概要を教えて',
  'シラバスを要約して',
  '次に何を学ぶべき？',
]

/** 標準表示（講義スケジュール + 資料 + チャット履歴） */
export const Default: Story = {
  render: () => (
    <InteractiveCourseScreen
      title="LLM講座 2026 Spring"
      lectures={mockLectures}
      nextLectureSlug="lecture-03"
      chats={mockChats}
      materials={mockMaterials}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/** 講義スケジュールのみ（資料・チャットなし） */
export const LecturesOnly: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
  },
}

/** コンテンツなし（新規コース） */
export const Empty: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
  },
}

/**
 * チャット参照対象外（isChatReferenceable=false）の教材が混在するケース。
 * Notion 以外の外部 URL を教材として登録した場合、受講生にはカードの
 * document_type ラベルの下に「この資料に対する質問は現在サポートされていません」
 * というサブラベルが表示される。リンクは別タブで開ける。
 *
 * @summary skipped 教材を含むコース
 */
export const WithSkippedMaterial: Story = {
  render: () => (
    <InteractiveCourseScreen
      title="LLM講座 2026 Spring"
      lectures={mockLectures}
      nextLectureSlug="lecture-03"
      chats={mockChats}
      materials={mockMaterialsWithSkipped}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}
