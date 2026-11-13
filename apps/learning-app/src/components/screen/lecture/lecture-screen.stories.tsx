import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { LectureScreen } from './lecture-screen'
import type { MaterialItem, QuizSummary, ChatHistoryItem } from './lecture-screen'
import { AppLayout } from '@/components/layout/AppLayout'
import { mockPdfCoverUrl } from '../_shared/material-card-story-data'
import { mockSidebarProps } from '../_shared/mock-sidebar-data'

const meta = {
  title: 'Screens/LectureScreen',
  component: LectureScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  // ファイル教材カードは onMaterialClick の有無で button / div が切り替わるため、
  // 本番同様のクリック可能な見た目・セマンティクスを再現する
  args: { onMaterialClick: fn() },
  decorators: [
    (Story) => {
      const [sidebarOpen, setSidebarOpen] = useState(true)
      return (
        <AppLayout
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          {...mockSidebarProps}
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

/**
 * コース単位で理解度チェックを利用しない設定（コースの quiz_disabled = true）。
 * 受験サマリや講義単位の利用可否に関わらず、理解度チェック関連 UI
 * （未受験カード・準備中カード・受験済み詳細・受験履歴）が一切表示されない。
 * 講義単位の is_quiz_available = false による「準備中」表示（QuizNotAvailable）とは別物。
 *
 * @summary コース単位で理解度チェック無効
 */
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

/**
 * インデックス化対象外（isIndexingSkipped=true）の教材が混在するケース。
 * Notion 以外の外部 URL を教材として登録した場合、受講生にはカードの
 * document_type ラベルの下に「この資料に対する質問は現在サポートされていません」
 * というサブラベルが表示される。リンクは別タブで開ける。
 *
 * @summary skipped 教材を含む講義
 */
export const WithSkippedMaterial: Story = {
  args: {
    title: '第7回: 外部リンク教材を含む講義',
    materials: mockMaterialsWithSkipped,
    quizSummary: null,
    chats: mockChats,
    promptSuggestions: mockPromptSuggestions,
  },
}

/**
 * 資料カードからそのまま保存できる講義。ダウンロードが許可されたファイル教材だけ、
 * カード右端にボタンが出る。カード本体を押すと従来どおり教材閲覧ページへ移動する。
 * 状態ごとの見え方は `Components/screen/lecture/LectureMaterialSection` を参照。
 *
 * @summary ダウンロードの導線を持つ講義画面
 */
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

/**
 * 教材取得中は対象の個別保存を止め、読み上げとツールチップで理由を伝える。
 * 外部リンクの閲覧は引き続き利用できる。
 * @summary 一括処理中
 */
export const BulkDownloadInProgress: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'downloading' } },
}

/**
 * 先に押した個別保存の準備中・順番待ちの表示を保ち、一括対象から重複して保存を開始しない。
 * @summary 個別保存後の一括処理待ち
 */
export const BulkDownloadWaiting: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'downloading' },
    downloadStates: { 'mat-1': 'downloading', 'mat-5': 'queued' },
  },
}

/**
 * 取得した教材をZIPへまとめている間、一括ボタンでZIP作成中と知らせる。
 * 対象の個別保存は引き続き操作を止める。
 * @summary ZIP作成中
 */
export const BulkDownloadCreatingZip: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'creating_zip' } },
}

/**
 * ZIP保存をブラウザへ渡したことを一括ボタンで知らせる。保存完了とは表示しない。
 * @summary 保存開始
 */
export const BulkDownloadStarted: Story = {
  args: { ...bulkDownloadArgs, archiveDownload: { phase: 'started', failedIds: [] } },
}

/**
 * 成功分のZIP保存を開始し、含まれなかった教材名だけを既存のダイアログで知らせる。
 * @summary 部分失敗
 */
export const BulkDownloadPartialFailure: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'started', failedIds: ['mat-3', 'mat-6'] },
  },
}

/**
 * 全件取得できなかったため、保存未開始と教材名を知らせる。
 * @summary 全件取得失敗
 */
export const BulkDownloadAllFailed: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'error', reason: 'fetch', failedIds: bulkTargetIds },
  },
}

/**
 * 本文取得後にZIP作成・保存準備に失敗し、ZIPを保存できなかったことを知らせる。
 * @summary ZIP作成・保存準備失敗
 */
export const BulkDownloadArchiveFailed: Story = {
  args: {
    ...bulkDownloadArgs,
    archiveDownload: { phase: 'error', reason: 'archive', failedIds: bulkTargetIds },
  },
}

/**
 * 合計100MBを超えたため保存を開始しなかったことを知らせる。追加の保存操作は置かない。
 * @summary 容量超過
 */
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
