import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem, QuizSummary, ChatHistoryItem } from './lecture-screen'
import { AppLayout } from '@/shells/web/components/AppLayout'
import { SidebarContent } from '@/features/navigation'
import { mockPdfCoverUrl } from '@/stories/fixtures/material-card-story-data'
import { materialGridColumns } from '@/components/material/material-grid-columns'
import { mockSidebarProps } from '@/stories/fixtures/mock-sidebar-data'

const meta = {
  title: 'Screens/LectureScreen',
  component: LectureScreen,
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
          activeLectureSlug="lecture-02"
        >
          <Story />
        </AppLayout>
      )
    },
  ],
} satisfies Meta<typeof LectureScreen>

export default meta
type Story = StoryObj<typeof meta>

const mockChats: ChatHistoryItem[] = [
  { id: '4', title: 'Self-Attentionの計算手順を教えて' },
  { id: '5', title: 'QKVの役割の違い' },
]

const mockMaterials: MaterialItem[] = [
  {
    id: 'mat-1',
    title: '講義スライド',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: mockPdfCoverUrl,
    description: 'PDF · 42ページ',
    externalUrl: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  {
    id: 'mat-2',
    title: 'Attention Is All You Need',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: null,
    description: '外部リンク · 論文',
    externalUrl: 'https://arxiv.org/abs/1706.03762',
    isIndexingSkipped: false,
    downloadable: false,
  },
  {
    id: 'mat-3',
    title: '演習ノートブック',
    documentType: 'file',
    fileType: 'ipynb',
    thumbnailUrl: null,
    description: 'Jupyter · 12セル',
    externalUrl: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
]

const mockMaterialsWithSkipped: MaterialItem[] = [
  ...mockMaterials,
  {
    id: 'mat-4',
    title: '参考文献リスト',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: null,
    description: '外部リンク',
    externalUrl: 'https://example.com/references',
    isIndexingSkipped: true,
    downloadable: false,
  },
]

/** ダウンロード導線を見るための教材セット（DL可 4 件 + DL不可のファイル 1 件 + リンク 1 件） */
const mockDownloadableMaterials: MaterialItem[] = [
  mockMaterials[0]!,
  {
    id: 'mat-5',
    title: '事前読解テキスト',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
    description: 'PDF · 8ページ',
    externalUrl: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  mockMaterials[2]!,
  {
    id: 'mat-6',
    title: '補足資料',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
    description: 'PDF · 3ページ',
    externalUrl: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  {
    id: 'mat-7',
    title: '配布不可の講義ノート',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
    description: 'PDF · 15ページ',
    externalUrl: null,
    isIndexingSkipped: false,
    downloadable: false,
  },
  mockMaterials[1]!,
]

const mockQuizSummary: QuizSummary = {
  bestScore: 8,
  bestTotal: 10,
  attemptCount: 2,
  topics: [
    { slug: 'self-attention', name: '自己注意機構', correct: 3, total: 3 },
    { slug: 'positional-encoding', name: '位置エンコーディング', correct: 2, total: 2 },
    { slug: 'layer-norm', name: '層正規化', correct: 1, total: 2 },
    { slug: 'multi-head-attention', name: 'マルチヘッド注意機構', correct: 2, total: 3 },
  ],
}

const mockPromptSuggestions = ['この講義を要約して', '重要なポイントは？', '演習問題を出して']

/** 受験済み。「詳細を見る」と「もう一度チェックする」が表示される */
export const WithQuizResult: Story = {
  args: {
    title: '第2回: Transformer アーキテクチャ',
    materials: mockMaterials,
    quizSummary: mockQuizSummary,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
  play: async ({ args, canvas }) => {
    // ファイル教材カードが button として描画され、クリックで教材ごと親へ通知される
    await userEvent.click(canvas.getByRole('button', { name: /講義スライド/ }))
    await expect(args.onMaterialClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'mat-1', documentType: 'file' })
    )
    await expect(
      materialGridColumns(
        canvas.getByText('講義スライド'),
        canvas.getByText('Attention Is All You Need')
      )
    ).toBe(2)
  },
}

/** 新レイアウトでは、教材カードを入力欄と同じ幅の 3 列に並べる */
export const MaterialCardLayout: Story = {
  args: {
    title: '第2回: Transformer アーキテクチャ',
    materials: mockMaterials,
    quizSummary: mockQuizSummary,
    materialCardLayout: true,
  },
  play: async ({ canvas }) => {
    await expect(
      materialGridColumns(
        canvas.getByText('講義スライド'),
        canvas.getByText('Attention Is All You Need')
      )
    ).toBe(3)
  },
}

/** 未実施（quizSummary が null）。理解度チェックカードに「未実施」が表示され、任意性の説明文と「チェックを受ける」ボタンも表示される */
export const NoQuizResult: Story = {
  args: {
    title: '第3回: ニューラルネットワーク入門',
    materials: mockMaterials.slice(0, 2),
    quizSummary: null,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
}

/** コンテンツなし（新規講義） */
export const Empty: Story = {
  args: {
    title: '第5回: RLHF とアラインメント',
    materials: [],
  },
}

/** is_quiz_available = true: 未実施でクリック可能。開始画面に遷移する前に任意性（宿題ではない・修了要件に影響しない）の説明文が表示される */
export const QuizAvailableNotTaken: Story = {
  args: {
    title: '第4回: ファインチューニング入門',
    materials: mockMaterials.slice(0, 2),
    quizSummary: {
      bestScore: 0,
      bestTotal: 0,
      attemptCount: 0,
      topics: [],
    },
    isQuizAvailable: true,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
}

/** is_quiz_available = false: 準備中、クリック不可 */
export const QuizNotAvailable: Story = {
  args: {
    title: '第6回: プロンプトエンジニアリング',
    materials: mockMaterials.slice(0, 2),
    quizSummary: null,
    isQuizAvailable: false,
    chats: [],
    promptSuggestions: mockPromptSuggestions,
  },
}

/** コースが理解度チェックを使わない設定なら、講義単位の「準備中」と違い関連 UI を一切出さない */
export const QuizDisabledCourse: Story = {
  args: {
    title: '第8回: 理解度チェックを運用しないコースの講義',
    materials: mockMaterials.slice(0, 2),
    quizSummary: mockQuizSummary,
    isQuizAvailable: true,
    isQuizDisabled: true,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
}

/** Notion 以外の外部 URL の教材はインデックス化されず、質問に対応していない旨のサブラベルが出る */
export const WithSkippedMaterial: Story = {
  args: {
    title: '第7回: 外部リンク教材を含む講義',
    materials: mockMaterialsWithSkipped,
    quizSummary: null,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
}

/** ダウンロードが許可されたファイル教材だけ右端にボタンが出る。状態ごとの見え方は LectureMaterialSection を参照 */
export const MaterialDownload: Story = {
  args: {
    title: '第1回: 大規模言語モデルの基礎',
    materials: mockDownloadableMaterials,
    quizSummary: null,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
    onDownloadMaterials: () => {},
    onDownloadAllMaterials: () => {},
  },
}

const bulkTargetIds = ['mat-1', 'mat-5', 'mat-3', 'mat-6']
const bulkDownloadArgs = {
  title: '第1回: 大規模言語モデルの基礎',
  materials: mockDownloadableMaterials,
  isQuizDisabled: true,
  onDownloadMaterials: fn(),
  onDownloadAllMaterials: fn(),
}

/** 一括の教材取得中は対象の個別保存を止めて理由を伝えるが、外部リンクは開ける */
export const BulkDownloadInProgress: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'downloading' } },
}

/** 先に押した個別保存の表示を保ち、一括対象から重複して保存を開始しない */
export const BulkDownloadWaiting: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'downloading' },
    downloadStates: { 'mat-1': 'downloading', 'mat-5': 'queued' },
  },
}

/** ZIP 作成中は一括ボタンで知らせ、対象の個別保存は止めたままにする */
export const BulkDownloadCreatingZip: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'creating_zip' } },
}

/** ZIP 保存をブラウザへ渡したことを知らせる。保存完了とは表示しない */
export const BulkDownloadStarted: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'started', failedIds: [] } },
}

/** 一部失敗では成功分の ZIP 保存を開始し、含まれなかった教材名をダイアログで知らせる */
export const BulkDownloadPartialFailure: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'started', failedIds: ['mat-3', 'mat-6'] },
  },
}

/** 全件取得に失敗したら、保存を開始していないことと教材名を知らせる */
export const BulkDownloadAllFailed: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'error', reason: 'fetch', failedIds: bulkTargetIds },
  },
}

/** 取得後の ZIP 作成・保存準備に失敗したら、ZIP を保存できなかったことを知らせる */
export const BulkDownloadArchiveFailed: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'error', reason: 'archive', failedIds: bulkTargetIds },
  },
}

/** 合計 100MB を超えたら保存を開始せずに知らせ、追加の保存操作は置かない */
export const BulkDownloadTooLarge: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'error', reason: 'too_large', failedIds: bulkTargetIds },
  },
}

function RenameChatStory() {
  const [chats, setChats] = useState<ChatHistoryItem[]>(mockChats)
  return (
    <LectureScreen
      title="第2回: Transformer アーキテクチャ"
      materials={mockMaterials}
      quizSummary={mockQuizSummary}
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

/** URL で始まるアラビア語の講義名も、アラビア語の本文方向で表示される。 */
export const ArabicUrlLeadingTitle: Story = {
  globals: { locale: 'en' },
  args: {
    title: 'https://example.com — هندسة بنية المحول',
    titleLocale: 'ar',
    materials: [],
  },
}
