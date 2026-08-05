import { useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LectureScreen } from './lecture-screen'
import type {
  MaterialItem,
  MaterialDownloadState,
  MaterialDownloadRun,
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

const EMPTY_RUN: MaterialDownloadRun = {
  total: 0,
  done: 0,
  failed: 0,
  stopped: 0,
  running: false,
}

/**
 * ダウンロードを模擬する wrapper。
 * 本実装（`useMaterialDownloadQueue`）と同じく **単一の待ち行列**で、
 * 押された順に 1 件ずつしか処理しない。カードのボタンを連打しても
 * 一括ボタンで積んでも、動きは同じになる。
 *
 * NOTE: 行列と集計のロジックを本実装から写している。story と実装がずれる余地があるので、
 * 本来は API クライアントを差し替えて `useMaterialDownloadQueue` 自体を回すべき。
 * 完了表示を畳むタイマー（`DONE_RESET_MS`）はここでは模擬していない。
 */
function DownloadSimulator({
  failIds = [],
  ...props
}: React.ComponentProps<typeof LectureScreen> & { failIds?: string[] }) {
  const [states, setStates] = useState<Record<string, MaterialDownloadState>>({})
  const [run, setRun] = useState<MaterialDownloadRun | null>(null)
  const runRef = useRef<MaterialDownloadRun | null>(null)
  const queue = useRef<MaterialItem[]>([])
  const pendingIds = useRef<Set<string>>(new Set())
  const draining = useRef(false)

  const writeRun = (next: MaterialDownloadRun | null) => {
    runRef.current = next
    setRun(next)
  }

  const drain = async () => {
    if (draining.current) return
    draining.current = true
    try {
      while (queue.current.length > 0) {
        const target = queue.current[0]!
        setStates((prev) => ({ ...prev, [target.id]: 'downloading' }))
        await new Promise((resolve) => setTimeout(resolve, 1200))
        const failed = failIds.includes(target.id)
        setStates((prev) => ({ ...prev, [target.id]: failed ? 'error' : 'done' }))
        const current = runRef.current ?? EMPTY_RUN
        writeRun(
          failed
            ? { ...current, failed: current.failed + 1 }
            : { ...current, done: current.done + 1 }
        )
        queue.current.shift()
        pendingIds.current.delete(target.id)
      }
    } finally {
      draining.current = false
      writeRun({ ...(runRef.current ?? EMPTY_RUN), running: false })
    }
  }

  const enqueue = (targets: MaterialItem[]) => {
    const fresh = targets.filter((m) => !pendingIds.current.has(m.id))
    if (fresh.length === 0) return
    // 処理役が止まっていればここから新しい実行。前の実行の集計は引き継がない
    const base = draining.current ? (runRef.current ?? EMPTY_RUN) : EMPTY_RUN
    writeRun({ ...base, total: base.total + fresh.length, running: true })
    fresh.forEach((m) => pendingIds.current.add(m.id))
    queue.current.push(...fresh)
    setStates((prev) => ({
      ...prev,
      ...Object.fromEntries(fresh.map((m) => [m.id, 'queued' as MaterialDownloadState])),
    }))
    void drain()
  }

  return (
    <InteractiveLectureScreen
      {...props}
      downloadStates={states}
      downloadRun={run}
      onDownloadMaterials={enqueue}
      onStopDownload={() => {
        // 本実装と同じく、押した瞬間に順番待ちを同期的に行列から抜く（処理中の 1 件は進む）
        const dropped = queue.current.splice(draining.current ? 1 : 0)
        if (dropped.length === 0) return
        dropped.forEach((m) => pendingIds.current.delete(m.id))
        setStates((prev) => {
          const next = { ...prev }
          dropped.forEach((m) => delete next[m.id])
          return next
        })
        if (runRef.current) {
          writeRun({
            ...runRef.current,
            total: runRef.current.total - dropped.length,
            stopped: runRef.current.stopped + dropped.length,
          })
        }
      }}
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
 * **複数のボタンを続けて押しても同時には走らない。** 押した順に待ち行列へ積まれ、
 * 上から 1 件ずつ処理される。2 件以上になると進捗行と中止が出る。
 *
 * 「一括ダウンロード」も同じ待ち行列に全件を積むだけで、ZIP にはしない。
 * だからカードのボタンを 1 つずつ押したときとまったく同じ動きになる。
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
 * ダウンロードに失敗したときの見え方。
 * 失敗した資料だけボタンが警告色になり、もう一度押して再試行できる。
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
 * 進行中の資料はスピナー、順番待ちの資料は薄いアイコン、完了した資料はチェックになる。
 * 進行中は一括ダウンロードのボタンが押せなくなる。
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
        'mat-1': 'done',
        'mat-5': 'downloading',
        'mat-3': 'queued',
        'mat-6': 'queued',
      }}
      onDownloadMaterials={() => {}}
      onStopDownload={() => {}}
    />
  ),
}
