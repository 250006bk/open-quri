import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { CourseScreen } from './course-screen'
import type { ChatHistoryItem, CourseMaterialItem, CourseLectureItem } from './course-screen'
import { AppLayout } from '@/shells/web/components/AppLayout'
import { SidebarContent } from '@/features/navigation'
import { longMaterialTitles, mockPdfCoverUrl } from '@/stories/fixtures/material-card-story-data'
import { materialGridColumns } from '@/components/material/material-grid-columns'
import { mockSidebarProps } from '@/stories/fixtures/mock-sidebar-data'

const meta = {
  title: 'Screens/CourseScreen',
  component: CourseScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  // 教材カードは onMaterialClick の有無で button / div が変わるので、本番と同じく渡しておく
  args: { onMaterialClick: fn() },
  decorators: [
    (Story) => {
      const [sidebarOpen, setSidebarOpen] = useState(true)
      return (
        <AppLayout
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          sidebar={<SidebarContent {...mockSidebarProps} />}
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
    fileType: 'pdf',
    thumbnailUrl: mockPdfCoverUrl,
    description: 'PDF · 3ページ',
    externalUrl: null,
    isIndexingSkipped: false,
  },
  {
    id: 'cmat-2',
    title: '参考文献リスト',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: null,
    description: '外部リンク',
    externalUrl: 'https://example.com/references',
    isIndexingSkipped: false,
  },
  {
    id: 'cmat-3',
    title: '環境構築ガイド',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
    description: 'PDF · 8ページ',
    externalUrl: null,
    isIndexingSkipped: false,
  },
]

const mockMaterialsWithSkipped: CourseMaterialItem[] = [
  ...mockMaterials,
  {
    id: 'cmat-4',
    title: '関連 YouTube 動画',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: null,
    description: '外部リンク',
    externalUrl: 'https://www.youtube.com/watch?v=example',
    isIndexingSkipped: true,
  },
]

const mockPromptSuggestions = [
  'このコースの概要を教えて',
  'シラバスを要約して',
  '次に何を学ぶべき？',
]

/** 標準表示（講義スケジュール + 資料 + チャット履歴） */
export const Default: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
    chats: mockChats,
    materials: mockMaterials,
    promptSuggestions: mockPromptSuggestions,
  },
  play: async ({ args, canvas }) => {
    // ファイル教材カードが button として描画され、クリックで教材ごと親へ通知される
    await userEvent.click(canvas.getByRole('button', { name: /コースシラバス/ }))
    await expect(args.onMaterialClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'cmat-1', documentType: 'file' })
    )
    await expect(
      materialGridColumns(canvas.getByText('コースシラバス'), canvas.getByText('参考文献リスト'))
    ).toBe(2)
  },
}

/** 講義スケジュールのみ（資料・チャットなし） */
export const LecturesOnly: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
  },
}

/** 提供終了したコースは情報アイコン付きの案内を本文色で出し、教材を空状態にするが、過去のチャットと講義への導線は残す */
export const Closed: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    closed: true,
    lectures: mockLectures,
    chats: mockChats,
    materials: [],
  },
}

/** コンテンツなし（新規コース） */
export const Empty: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
  },
}

/** Notion 以外の外部 URL の教材はインデックス化されず、質問に対応していない旨のサブラベルが出る */
export const WithSkippedMaterial: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    lectures: mockLectures,
    nextLectureSlug: 'lecture-03',
    chats: mockChats,
    materials: mockMaterialsWithSkipped,
    promptSuggestions: mockPromptSuggestions,
  },
}

function RenameChatStory() {
  const [chats, setChats] = useState<ChatHistoryItem[]>(mockChats)
  return (
    <CourseScreen
      title="LLM講座 2026 Spring"
      lectures={mockLectures}
      nextLectureSlug="lecture-03"
      promptSuggestions={mockPromptSuggestions}
      chats={chats}
      onRenameChat={(chat, title) =>
        setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, title } : c)))
      }
    />
  )
}

export const RenameChat: Story = {
  render: () => <RenameChatStory />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: /その他の操作/ })[0])
    await userEvent.click(within(document.body).getByRole('menuitem', { name: '名前を変更' }))
    const input = canvas.getByRole('textbox', { name: /の名前を変更$/ })
    await userEvent.clear(input)
    await userEvent.type(input, 'Attentionの復習{enter}')
    await expect(canvas.getByText('Attentionの復習')).toBeVisible()
  },
}

/** 新レイアウトでは日英混在や非常に長い教材名も、カード内で省略されてはみ出さない */
export const MaterialCardLayoutLongTitles: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    materials: [mockMaterials[0], mockMaterials[0], mockMaterialsWithSkipped.at(-1)!].map(
      (m, i) => ({ ...m, id: `long-${i}`, title: longMaterialTitles[i] })
    ),
    materialCardLayout: true,
  },
  play: async ({ canvas }) => {
    await expect(
      materialGridColumns(
        canvas.getByText(longMaterialTitles[0]),
        canvas.getByText(longMaterialTitles[1])
      )
    ).toBe(3)
  },
}

/** 質問非対応の警告をファイル種類の左に置き、カードの高さを揃えて表示する。 */
export const MaterialCardLayoutWithNotices: Story = {
  args: {
    title: 'LLM講座 2026 Spring',
    materials: [
      mockMaterials[0],
      { ...mockMaterials[0], id: 'skipped-pdf', isIndexingSkipped: true },
      mockMaterialsWithSkipped.at(-1)!,
    ],
    materialCardLayout: true,
  },
}

/** メタ情報がなくても警告の有無で表紙の開始位置を揃える。 */
export const MaterialCardLayoutWithoutMetadata: Story = {
  args: {
    ...MaterialCardLayoutWithNotices.args,
    materials: [false, true].map((isIndexingSkipped, index) => ({
      ...mockMaterials[0],
      id: `no-metadata-${index}`,
      fileType: null,
      thumbnailUrl: null,
      description: undefined,
      isIndexingSkipped,
    })),
  },
  play: async ({ canvasElement }) => {
    const cards = Array.from(canvasElement.querySelectorAll('[data-card-body]'))
    await expect(cards).toHaveLength(2)
    const offsets = cards.map(
      (card) =>
        card.lastElementChild!.getBoundingClientRect().top - card.getBoundingClientRect().top
    )
    await expect(offsets[1]).toBeCloseTo(offsets[0], 1)
  },
}

/** アラビア語のコース名と英語へフォールバックした講義名は、それぞれの本文方向で表示される。 */
export const ArabicCourseWithEnglishLecture: Story = {
  globals: { locale: 'en' },
  args: {
    title: 'Quri: مقدمة في النماذج اللغوية',
    titleLocale: 'ar',
    lectures: [
      {
        slug: 'lecture-01',
        title: 'Lecture 1: Fundamentals of Large Language Models',
        titleLocale: 'en',
      },
    ],
  },
}
