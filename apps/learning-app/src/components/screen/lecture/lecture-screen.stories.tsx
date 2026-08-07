import { useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LectureScreen } from './lecture-screen'
import type {
  MaterialItem,
  MaterialDownloadState,
  MaterialDownloadErrorReason,
  QuizSummary,
  ChatHistoryItem,
  ContentPreview,
} from './lecture-screen'
import { AppLayout } from '@/components/layout/AppLayout'
import { mockSidebarProps } from '../_shared/mock-sidebar-data'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FileText, MessageCirclePlus, RotateCcw, Play } from 'lucide-react'

const meta = {
  title: 'Screens/LectureScreen',
  component: LectureScreen,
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
    description: 'PDF · 42ページ',
    externalUrl: null,
    googleDriveFileId: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  {
    id: 'mat-2',
    title: 'Attention Is All You Need',
    documentType: 'link',
    description: '外部リンク · 論文',
    externalUrl: 'https://arxiv.org/abs/1706.03762',
    googleDriveFileId: null,
    isIndexingSkipped: false,
    downloadable: false,
  },
  {
    id: 'mat-3',
    title: '演習ノートブック',
    documentType: 'file',
    description: 'Jupyter · 12セル',
    externalUrl: null,
    googleDriveFileId: null,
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
    description: '外部リンク',
    externalUrl: 'https://example.com/references',
    googleDriveFileId: null,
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
    description: 'PDF · 8ページ',
    externalUrl: null,
    googleDriveFileId: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  mockMaterials[2]!,
  {
    id: 'mat-6',
    title: '補足資料',
    documentType: 'file',
    description: 'PDF · 3ページ',
    externalUrl: null,
    googleDriveFileId: null,
    isIndexingSkipped: false,
    downloadable: true,
  },
  {
    id: 'mat-7',
    title: '配布不可の講義ノート',
    documentType: 'file',
    description: 'PDF · 15ページ',
    externalUrl: null,
    googleDriveFileId: null,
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

function mockMaterialPreview(mat: MaterialItem): ContentPreview {
  return {
    title: mat.title,
    description: mat.description,
    openAction: mat.documentType === 'link' ? 'external' : 'fullscreen',
    preview: (
      <div className="flex h-48 items-center justify-center text-muted-foreground">
        <FileText className="mr-2 size-5" />
        {mat.title} プレビュー
      </div>
    ),
  }
}

function quizPreview(summary: QuizSummary | null | undefined, onClose: () => void): ContentPreview {
  if (summary == null || summary.attemptCount === 0) {
    return {
      title: '理解度チェック',
      description: 'この講義の理解度をチェックしましょう',
      preview: (
        <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
          <p className="text-sm">問題に回答して理解度を確認できます</p>
        </div>
      ),
      actions: (
        <Button onClick={onClose}>
          <Play className="size-4" />
          始める
        </Button>
      ),
    }
  }

  const bestPct =
    summary.bestTotal > 0 ? Math.round((summary.bestScore / summary.bestTotal) * 100) : 0
  return {
    title: '理解度チェック',
    description: `最高点 ${bestPct}%（${summary.attemptCount}回受験）`,
    preview: (
      <div className="p-5">
        <div className="mb-4 space-y-2 text-center">
          <div className="text-4xl font-bold tabular-nums text-foreground">{bestPct}%</div>
          <p className="text-sm text-muted-foreground">
            {summary.bestScore}問正解 / {summary.bestTotal}問中（最高点）
          </p>
          <div className="mx-auto h-1.5 w-1/3 rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${bestPct}%` }}
            />
          </div>
        </div>
        {summary.topics.length > 0 && (
          <div className="space-y-1.5">
            {summary.topics.map((topic) => {
              const topicPct = topic.total > 0 ? Math.round((topic.correct / topic.total) * 100) : 0
              return (
                <div
                  key={topic.slug}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                >
                  <Badge variant="outline" className="text-xs">
                    {topic.name}
                  </Badge>
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {topic.correct}/{topic.total}{' '}
                    <span className="text-muted-foreground/60">({topicPct}%)</span>
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    ),
    actions: (
      <>
        <Button variant="outline" onClick={onClose}>
          <MessageCirclePlus className="size-4" />
          チャットに追加
        </Button>
        <Button onClick={onClose}>
          <RotateCcw className="size-4" />
          リトライする
        </Button>
      </>
    ),
  }
}

function InteractiveLectureScreen(props: React.ComponentProps<typeof LectureScreen>) {
  const [preview, setPreview] = useState<ContentPreview | null>(null)
  return (
    <LectureScreen
      {...props}
      previewContent={preview}
      onMaterialClick={(mat) => setPreview(mockMaterialPreview(mat))}
      onQuizClick={() => setPreview(quizPreview(props.quizSummary, () => setPreview(null)))}
      onSessionClick={() => setPreview(null)}
      onClosePreview={() => setPreview(null)}
      onAddToContext={() => setPreview(null)}
      onOpen={() => setPreview(null)}
    />
  )
}

/**
 * ダウンロードを模擬する wrapper。
 * 本実装（`useMaterialDownloadQueue`）と同じく単一の待ち行列で、押された順に
 * 1 件ずつしか処理しない。
 *
 * NOTE: 行列のロジックを本実装から写しているため、ずれる余地がある。
 * 起動済み表示を畳むタイマー（`STARTED_RESET_MS`）は模擬していない。
 */
function DownloadSimulator({
  failIds = [],
  ...props
}: React.ComponentProps<typeof LectureScreen> & { failIds?: string[] }) {
  const [states, setStates] = useState<Record<string, MaterialDownloadState>>({})
  const queue = useRef<MaterialItem[]>([])
  const pendingIds = useRef<Set<string>>(new Set())
  const draining = useRef(false)

  const [errorReasons, setErrorReasons] = useState<Record<string, MaterialDownloadErrorReason>>({})

  const drain = async () => {
    if (draining.current) return
    draining.current = true
    try {
      while (queue.current.length > 0) {
        const target = queue.current[0]!
        setStates((prev) => ({ ...prev, [target.id]: 'downloading' }))
        await new Promise((resolve) => setTimeout(resolve, 1200))
        const failed = failIds.includes(target.id)
        setStates((prev) => ({ ...prev, [target.id]: failed ? 'error' : 'started' }))
        // 失敗したら理由も残す（本実装は 4xx=unavailable / 通信系=network。ここでは network 固定）
        if (failed) setErrorReasons((prev) => ({ ...prev, [target.id]: 'network' }))
        queue.current.shift()
        pendingIds.current.delete(target.id)
      }
    } finally {
      draining.current = false
    }
  }

  const enqueue = (targets: MaterialItem[]) => {
    const fresh = targets.filter((m) => !pendingIds.current.has(m.id))
    if (fresh.length === 0) return
    fresh.forEach((m) => pendingIds.current.add(m.id))
    queue.current.push(...fresh)
    setStates((prev) => ({
      ...prev,
      ...Object.fromEntries(fresh.map((m) => [m.id, 'queued' as MaterialDownloadState])),
    }))
    setErrorReasons((prev) => {
      const next = { ...prev }
      fresh.forEach((m) => delete next[m.id])
      return next
    })
    void drain()
  }

  return (
    <InteractiveLectureScreen
      {...props}
      downloadStates={states}
      downloadErrorReasons={errorReasons}
      onDownloadMaterials={enqueue}
    />
  )
}

const mockPromptSuggestions = ['この講義を要約して', '重要なポイントは？', '演習問題を出して']

/** 受験済み（カードクリックでプレビューが開く）。「詳細を見る」と「もう一度チェックする」が表示される */
export const WithQuizResult: Story = {
  render: () => (
    <InteractiveLectureScreen
      title="第2回: Transformer アーキテクチャ"
      materials={mockMaterials}
      quizSummary={mockQuizSummary}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/** 未実施（quizSummary が null）。理解度チェックカードに「未実施」が表示され、任意性の説明文と「チェックを受ける」ボタンも表示される */
export const NoQuizResult: Story = {
  render: () => (
    <InteractiveLectureScreen
      title="第3回: ニューラルネットワーク入門"
      materials={mockMaterials.slice(0, 2)}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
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
  render: () => (
    <InteractiveLectureScreen
      title="第4回: ファインチューニング入門"
      materials={mockMaterials.slice(0, 2)}
      quizSummary={{
        bestScore: 0,
        bestTotal: 0,
        attemptCount: 0,
        topics: [],
      }}
      isQuizAvailable={true}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/** is_quiz_available = false: 準備中、クリック不可 */
export const QuizNotAvailable: Story = {
  render: () => (
    <InteractiveLectureScreen
      title="第6回: プロンプトエンジニアリング"
      materials={mockMaterials.slice(0, 2)}
      quizSummary={null}
      isQuizAvailable={false}
      chats={[]}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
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
  render: () => (
    <InteractiveLectureScreen
      title="第8回: 理解度チェックを運用しないコースの講義"
      materials={mockMaterials.slice(0, 2)}
      quizSummary={mockQuizSummary}
      isQuizAvailable={true}
      isQuizDisabled={true}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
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
  render: () => (
    <InteractiveLectureScreen
      title="第7回: 外部リンク教材を含む講義"
      materials={mockMaterialsWithSkipped}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/**
 * 資料カードからそのまま保存できる状態。
 * ダウンロードが許可された資料だけ、カード右端にダウンロードボタンが出る。
 * 配布不可の資料と外部リンクにはボタンを出さない（押せないボタンを並べない）。
 * カード本体を押すと従来どおりプレビューが開き、ボタンだけが独立して押せる。
 *
 * 複数のボタンを続けて押しても同時には走らない。押した順に待ち行列へ積まれ、
 * 上から 1 件ずつ処理される。保存が始まった後の進捗・取り消しは
 * ブラウザ標準のダウンロード UI に委ねる（アプリ内に進捗表示は持たない）。
 *
 * 「一括ダウンロード」も同じ待ち行列に全件を積むだけで、ZIP にはしない。
 * だからカードのボタンを 1 つずつ押したときとまったく同じ動きになる。
 *
 * アイコンが色付きに変わるのは「保存を起動した」ところまでで、保存が終わったことは
 * 表さない（転送はブラウザの管轄で、完了も中止も JS からは観測できない）。
 * 実際に保存できたかはブラウザ標準のダウンロード UI が示す。
 *
 * @summary ダウンロードの導線（カードごと / 一括）
 */
export const MaterialDownload: Story = {
  render: () => (
    <DownloadSimulator
      title="第1回: 大規模言語モデルの基礎"
      materials={mockDownloadableMaterials}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/**
 * ダウンロードできるファイルが 1 件しかない講義。
 * 一括ボタンはカードのボタンと機能が同じになるため出さない。
 *
 * `downloadable` は「配布を許可するか」の設定でしかなく外部リンク教材にも立つので、
 * 一括の対象はファイル教材だけに絞っている。この story のリンク教材は
 * `downloadable: true` だが、対象には数えない。
 *
 * @summary ダウンロード対象が 1 件（一括ボタンなし）
 */
export const SingleDownloadableMaterial: Story = {
  render: () => (
    <DownloadSimulator
      title="第1回: 大規模言語モデルの基礎"
      materials={[
        mockDownloadableMaterials[0]!,
        { ...mockMaterials[1]!, downloadable: true },
        { ...mockDownloadableMaterials[4]! },
      ]}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
    />
  ),
}

/**
 * タッチ主体の端末（iPhone / iPad / Android）で開いたときの見え方。
 * 一括ダウンロードのボタンだけを出さず、カードごとのダウンロードはそのまま残す。
 *
 * これらのブラウザは **1 回のタップにつき保存を 1 回しか認めない**ため、
 * 「1 件ずつ順番に保存を起動する」実装では 2 件目以降が無言で捨てられる
 * （2026-08-07 の iPhone Safari 実機検証で、4 件の一括に対し保存されたのは 1 件目のみ）。
 * さらに保存の成否は JS から観測できないので、そのままではアプリが
 * 全件成功したものとして完了表示を出してしまう。落ちていないのに「完了」と伝えるより、
 * 成立しない導線を出さない方を選んでいる。
 *
 * 判定は `navigator.maxTouchPoints`（`lib/bulkDownloadSupport`）。UA 判定にしないのは
 * iPadOS Safari が UA に `Macintosh` を含み、デスクトップと見分けられないため。
 *
 * @summary タッチ端末では一括ボタンを出さない
 */
export const MaterialDownloadOnTouchDevice: Story = {
  globals: { viewport: { value: 'iphonePro' } },
  render: () => (
    <DownloadSimulator
      title="第1回: 大規模言語モデルの基礎"
      materials={mockDownloadableMaterials}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
      supportsBulkDownload={false}
    />
  ),
}

/**
 * ダウンロードに失敗したときの見え方。
 * 失敗した資料だけボタンが警告色になり、もう一度押して再試行できる。
 * 警告アイコンにホバーすると失敗の理由（通信失敗 / 配布停止・削除）が tooltip で出る。
 * 順番に処理している途中で 1 件失敗しても、残りの資料は続けて保存される。
 *
 * このストーリーでは「演習ノートブック」が必ず失敗する。
 *
 * @summary ダウンロード失敗と再試行
 */
export const MaterialDownloadFailed: Story = {
  render: () => (
    <DownloadSimulator
      title="第1回: 大規模言語モデルの基礎"
      materials={mockDownloadableMaterials}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
      failIds={['mat-3']}
    />
  ),
}

/**
 * 順次ダウンロードが進行中の瞬間を固定表示したもの。
 * 進行中の資料はスピナー、順番待ちの資料は薄いアイコン、保存を起動できた資料は色が濃くなる。
 * カードの状態表示がすべてで、アプリ内に進捗行・中止は無い。
 *
 * @summary 順次ダウンロードの進行中表示
 */
export const SequentialDownloadInProgress: Story = {
  render: () => (
    <LectureScreen
      title="第1回: 大規模言語モデルの基礎"
      materials={mockDownloadableMaterials}
      quizSummary={null}
      chats={mockChats}
      promptSuggestions={mockPromptSuggestions}
      downloadStates={{
        'mat-1': 'started',
        'mat-5': 'downloading',
        'mat-3': 'queued',
        'mat-6': 'queued',
      }}
      onDownloadMaterials={() => {}}
    />
  ),
}
