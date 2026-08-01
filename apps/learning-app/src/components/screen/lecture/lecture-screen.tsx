import { useState } from 'react'
import {
  BadgeCheck,
  Ban,
  CornerDownLeft,
  ExternalLink,
  FileText,
  MessageCircle,
} from 'lucide-react'
import { Checkbox } from '@quri/ui/checkbox'
import { TopicScoreList } from '@/features/quiz'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
  PromptInputContextChips,
} from '@/components/ui/prompt-input'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { ChatSuggestions, ChatSuggestion } from '@/components/ui/chat-suggestion'
import { t } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import { formatScheduleParts } from '@/lib/date'
import { ContentCard } from '../_shared/content-card'
import { ContentPreviewDialog } from '../_shared/content-preview-dialog'
import {
  MaterialDownloadButton,
  type MaterialDownloadState,
} from '../_shared/material-download-button'
import type { ChatHistoryItem, ContentPreview } from '../_shared/types'
import { Button } from '@quri/ui/button'

// --- 型定義 ---

export type { ChatHistoryItem, ContentPreview }
export type { MaterialDownloadState }

export type MaterialItem = {
  id: string
  title: string
  documentType: 'file' | 'link'
  /** 補助テキスト（例: 'PDF · 42ページ', '外部リンク'） */
  description?: string
  /**
   * LinkDocument の外部 URL。HTTP(S) リンクのときに設定される。
   * 非 HTTP(S) の LinkDocument の場合は null（クリック不可として表示）。
   * FileDocument の場合も null。
   */
  externalUrl: string | null
  /**
   * 紐づく Google ドライブのファイル ID（Colab 連携用）。
   * 値があれば Colab 導線を表示する。BE 側でノートブック教材にのみ設定される。
   */
  googleDriveFileId: string | null
  /**
   * インデックス処理が skipped かどうか。true の場合、受講生に
   * 「この資料に対する質問は現在サポートされていません」の補助テキストを表示する。
   */
  isIndexingSkipped: boolean
  /**
   * ダウンロード可否（教材の downloadable フラグ）。
   * true のときだけカードにダウンロードボタンを出す。link 教材は常に false。
   */
  downloadable: boolean
}

export type QuizSessionItem = {
  sessionId: string
  score: number
  totalQuestions: number
  createdAt: string
}

export type QuizSummary = {
  bestScore: number
  bestTotal: number
  attemptCount: number
  topics: Array<{ slug: string; name: string; correct: number; total: number }>
}

export type LectureScreenProps = {
  /** 講義タイトル */
  title: string
  /** 教材一覧 */
  materials: MaterialItem[]
  /** 理解度テスト受験サマリ (null = 取得失敗/読み込み中) */
  quizSummary?: QuizSummary | null
  /** 受験履歴 */
  quizSessions?: QuizSessionItem[]
  /** 理解度チェックが利用可能か（APIの is_quiz_available フラグ） */
  isQuizAvailable?: boolean
  /**
   * コース単位で理解度チェックを無効にするか（コースの quiz_disabled フラグ）。
   * true のとき理解度チェック関連 UI（未受験カード・準備中カード・受験済み詳細・受験履歴）を
   * 一切表示しない。講義単位の isQuizAvailable による「準備中」表示とは独立した設定値。
   */
  isQuizDisabled?: boolean
  /** プロンプト入力のプレースホルダ */
  placeholder?: string
  /** 入力欄の上に表示するプロンプトサジェスト */
  promptSuggestions?: string[]
  /** このスコープのチャット履歴 */
  chats?: ChatHistoryItem[]
  /** プレビューダイアログに表示する内容（設定時にダイアログが開く） */
  previewContent?: ContentPreview | null
  /** 教材クリック時のコールバック（プレビューを開く） */
  onMaterialClick?: (material: MaterialItem) => void
  /** 外部リンク教材クリック時のコールバック（external_url が設定されている link 教材のみ） */
  onLinkMaterialClick?: (material: MaterialItem) => void
  /**
   * 教材 ID ごとのダウンロード進行状態。未設定の教材は idle 扱い。
   * 単体ダウンロードも順次ダウンロードもこの Record だけで表現する。
   */
  downloadStates?: Record<string, MaterialDownloadState>
  /**
   * ダウンロード開始時のコールバック。単体ボタンは 1 件、選択ダウンロードは複数件を渡す。
   * 複数件は「利用者がボタンを 1 つずつ押したのと同じ」= 順番に 1 件ずつ処理する想定。
   */
  onDownloadMaterials?: (materials: MaterialItem[]) => void
  /** 進行中のダウンロードを中止する */
  onStopDownload?: () => void
  /** 複数選択してまとめてダウンロードする導線を出すか（既定: false） */
  selectableDownload?: boolean
  /** 理解度チェックカードクリック時のコールバック */
  onQuizClick?: () => void
  /** 受験結果クリック時のコールバック */
  onSessionClick?: (sessionId: string) => void
  /** 追加済みコンテキスト */
  attachedContexts?: PromptInputContextItem[]
  /** 追加可能なコンテキスト */
  availableContexts?: PromptInputContextItem[]
  /** コンテキスト追加 */
  onAttachContext?: (item: PromptInputContextItem) => void
  /** コンテキスト削除 */
  onDetachContext?: (id: string) => void
  /** プロンプト送信時のコールバック */
  onSubmit?: (value: string) => void
  /** プロンプトサジェストクリック時のコールバック */
  onPromptSuggestionClick?: (text: string) => void
  /** チャット履歴クリック時のコールバック */
  onChatClick?: (chat: ChatHistoryItem) => void
  /** プレビューダイアログを閉じる */
  onClosePreview?: () => void
  /** プレビューからチャットに追加 */
  onAddToContext?: () => void
  /** プレビューから全画面で開く / 別タブで開く */
  onOpen?: () => void
}

// --- メインコンポーネント ---

/**
 * 講義画面 — 講義スコープの会話空間。
 * Presentational component: props で受け取った状態を描画するだけ。
 */
export function LectureScreen({
  title,
  materials,
  quizSummary,
  quizSessions = [],
  isQuizAvailable,
  isQuizDisabled,
  placeholder = t('lecture_prompt_placeholder'),
  promptSuggestions = [],
  attachedContexts = [],
  availableContexts = [],
  chats = [],
  previewContent,
  onAttachContext,
  onDetachContext,
  onMaterialClick,
  onLinkMaterialClick,
  downloadStates = {},
  onDownloadMaterials,
  onStopDownload,
  selectableDownload = false,
  onQuizClick,
  onSessionClick,
  onSubmit,
  onPromptSuggestionClick,
  onChatClick,
  onClosePreview,
  onAddToContext,
  onOpen,
}: LectureScreenProps) {
  const locale = useLocaleStore((s) => s.locale)
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const downloadableMaterials = materials.filter((m) => m.downloadable)
  const canDownload = onDownloadMaterials != null && downloadableMaterials.length > 0
  // 「選択してまとめて」は 2 件以上ないと単体ボタンと変わらないので出さない
  const canSelectDownload = canDownload && selectableDownload && downloadableMaterials.length >= 2

  // 進捗は downloadStates から導出する（画面側に進捗の複製を持たない）
  const inFlight = Object.values(downloadStates)
  const activeTotal = inFlight.filter((s) => s !== 'idle').length
  const settled = inFlight.filter((s) => s === 'done' || s === 'error').length
  const running = inFlight.some((s) => s === 'downloading' || s === 'queued')
  // 単体ダウンロードはボタンのスピナーで足りるので、進捗行は複数件のときだけ出す
  const showProgress = activeTotal >= 2

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedIds([])
  }
  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const startSelectedDownload = () => {
    const targets = downloadableMaterials.filter((m) => selectedIds.includes(m.id))
    if (targets.length === 0) return
    onDownloadMaterials?.(targets)
    exitSelectMode()
  }

  const bestPct =
    quizSummary != null && quizSummary.bestTotal > 0
      ? Math.round((quizSummary.bestScore / quizSummary.bestTotal) * 100)
      : null
  // コース単位で理解度チェックが無効なら quiz 関連 UI を一切表示しない
  const hideQuiz = isQuizDisabled === true
  const showQuizUnavailableCard =
    !hideQuiz &&
    (quizSummary == null || quizSummary.attemptCount === 0) &&
    isQuizAvailable === false
  const showContentCardGrid = materials.length > 0 || showQuizUnavailableCard
  return (
    <div className="relative flex h-full flex-col items-center overflow-y-auto px-6">
      {/* 上部スペーサー */}
      <div className="shrink-0 basis-[8vh] lg:basis-[20vh]" />

      {/* コンテンツ */}
      <div className="relative z-10 mx-auto w-full max-w-2xl space-y-8">
        {/* タイトル */}
        <div className="space-y-1 text-center">
          <p className="text-xs font-medium text-muted-foreground">{t('lecture_label')}</p>
          <h1 className="text-2xl font-medium tracking-tight text-foreground">{title}</h1>
        </div>

        {/* プロンプトサジェスト + 入力 */}
        <div className="space-y-4">
          {promptSuggestions.length > 0 && (
            <ChatSuggestions className="justify-center">
              {promptSuggestions.map((text) => (
                <ChatSuggestion key={text} onClick={() => onPromptSuggestionClick?.(text)}>
                  {text}
                </ChatSuggestion>
              ))}
            </ChatSuggestions>
          )}
          <PromptInput
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              const textarea = form.querySelector('textarea')
              if (textarea?.value && onSubmit) {
                onSubmit(textarea.value)
              }
            }}
          >
            <PromptInputContextChips items={attachedContexts} onRemove={onDetachContext} />
            <PromptInputTextarea placeholder={placeholder} />
            <PromptInputActions className="justify-between">
              <PromptInputContextPicker
                attached={attachedContexts}
                available={availableContexts}
                onAttach={onAttachContext}
                onDetach={onDetachContext}
              />
              <PromptInputSubmit>
                <CornerDownLeft className="size-4" />
                <span className="sr-only">{t('common_send')}</span>
              </PromptInputSubmit>
            </PromptInputActions>
          </PromptInput>
        </div>

        {/* コンテンツカード（教材 + 理解度チェック） */}
        {showContentCardGrid && (
          <div className="space-y-3">
            {/* 選択ダウンロードのツールバー */}
            {canSelectDownload && !selectMode && !running && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectMode(true)}
                  className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {t('lecture_materials_select_start')}
                </button>
              </div>
            )}
            {selectMode && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {t('lecture_materials_select_hint')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === downloadableMaterials.length
                          ? []
                          : downloadableMaterials.map((m) => m.id)
                      )
                    }
                    className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    {selectedIds.length === downloadableMaterials.length
                      ? t('lecture_materials_select_clear')
                      : t('lecture_materials_select_all')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={exitSelectMode}
                  className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  {t('lecture_materials_select_cancel')}
                </button>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {materials.map((material) => {
                const notice = material.isIndexingSkipped ? (
                  <>
                    <Ban className="size-3 shrink-0" aria-hidden="true" />
                    <span>{t('material_chat_unsupported_notice')}</span>
                  </>
                ) : undefined
                const isLink = material.documentType === 'link'
                const icon = isLink ? (
                  <ExternalLink className="size-4" />
                ) : (
                  <FileText className="size-4" />
                )

                // 選択モード: ダウンロード可能な教材だけ選べる。他は減光して操作させない
                if (selectMode) {
                  return material.downloadable ? (
                    <ContentCard
                      key={material.id}
                      icon={icon}
                      label={material.title}
                      description={material.description}
                      notice={notice}
                      selected={selectedIds.includes(material.id)}
                      leading={
                        <Checkbox
                          checked={selectedIds.includes(material.id)}
                          onCheckedChange={() => toggleSelected(material.id)}
                          aria-label={material.title}
                        />
                      }
                      onClick={() => toggleSelected(material.id)}
                    />
                  ) : (
                    <div key={material.id} className="opacity-50">
                      <ContentCard
                        icon={icon}
                        label={material.title}
                        description={material.description}
                        notice={notice}
                      />
                    </div>
                  )
                }

                // 通常モード: ダウンロード可能なファイル教材だけ右端にボタンを出す
                const actions =
                  canDownload && material.downloadable ? (
                    <MaterialDownloadButton
                      state={downloadStates[material.id] ?? 'idle'}
                      onDownload={() => onDownloadMaterials?.([material])}
                    />
                  ) : undefined

                return isLink && material.externalUrl != null ? (
                  // HTTP(S) リンク: 別タブで直接開く
                  <a
                    key={material.id}
                    href={material.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                    aria-label={material.title}
                    onClick={() => onLinkMaterialClick?.(material)}
                  >
                    <ContentCard
                      icon={icon}
                      label={material.title}
                      description={material.description}
                      notice={notice}
                    />
                  </a>
                ) : isLink ? (
                  // 非 HTTP(S) リンク: クリック不可カード
                  <div key={material.id} className="cursor-not-allowed">
                    <ContentCard
                      icon={icon}
                      label={material.title}
                      description={t('common_unavailable')}
                      notice={notice}
                    />
                  </div>
                ) : (
                  // ファイル教材: プレビューダイアログを開く
                  <ContentCard
                    key={material.id}
                    icon={icon}
                    label={material.title}
                    description={material.description}
                    notice={notice}
                    actions={actions}
                    onClick={onMaterialClick ? () => onMaterialClick(material) : undefined}
                  />
                )
              })}
              {showQuizUnavailableCard && !selectMode && (
                <ContentCard
                  icon={<BadgeCheck className="size-4" />}
                  label={t('lecture_quiz_unavailable_label')}
                  description={t('lecture_quiz_unavailable_description')}
                />
              )}
            </div>

            {/* 選択ダウンロードの実行ボタン */}
            {selectMode && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={selectedIds.length === 0}
                  onClick={startSelectedDownload}
                >
                  {t('lecture_materials_download_selected', { count: selectedIds.length })}
                </Button>
              </div>
            )}

            {/* 順次ダウンロードの進捗（複数件のときのみ） */}
            {showProgress && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/80 px-4 py-3 backdrop-blur-sm"
                role="status"
              >
                <span className="text-xs text-secondary-foreground">
                  {running
                    ? t('lecture_materials_download_progress', {
                        done: settled + 1 > activeTotal ? activeTotal : settled + 1,
                        total: activeTotal,
                      })
                    : t('lecture_materials_download_complete', { total: activeTotal })}
                </span>
                {running && onStopDownload && (
                  <button
                    type="button"
                    onClick={onStopDownload}
                    className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    {t('lecture_materials_download_stop')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 理解度チェック（未受験 + 利用可能の場合） */}
        {!hideQuiz &&
          (quizSummary == null || quizSummary.attemptCount === 0) &&
          isQuizAvailable !== false && (
            <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-4 space-y-3">
              <p className="text-base font-semibold">{t('lecture_quiz_unattempted_title')}</p>
              <div className="space-y-1">
                <p className="text-sm text-secondary-foreground">
                  {t('lecture_quiz_unattempted_description_1')}
                </p>
                <p className="text-sm text-secondary-foreground">
                  {t('lecture_quiz_unattempted_description_2')}
                </p>
              </div>
              <Button size="sm" onClick={onQuizClick}>
                {t('lecture_quiz_take_button')}
              </Button>
            </div>
          )}

        {/* 理解度チェック詳細（受験済みの場合のみ表示） */}
        {!hideQuiz && quizSummary != null && quizSummary.attemptCount > 0 && (
          <>
            <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{t('lecture_quiz_section_title')}</h3>
                <span className="text-xs text-muted-foreground">
                  {t('lecture_quiz_attempt_count', { count: quizSummary.attemptCount })}
                </span>
              </div>
              <div className="text-center space-y-1">
                <div className="text-3xl font-bold tabular-nums">{bestPct ?? 0}%</div>
                <p className="text-xs text-muted-foreground">
                  {t('lecture_quiz_best_label', {
                    score: quizSummary.bestScore,
                    total: quizSummary.bestTotal,
                  })}
                </p>
              </div>
              <TopicScoreList topics={quizSummary.topics} />
              <div className="flex justify-end">
                <Button size="sm" onClick={onQuizClick}>
                  {t('lecture_quiz_retake_button')}
                </Button>
              </div>
            </div>

            {/* 受験履歴 */}
            {quizSessions.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {t('lecture_quiz_sessions_heading')}
                </p>
                <div className="divide-y divide-border rounded-xl border border-border bg-card/80 backdrop-blur-sm">
                  {quizSessions.map((session) => {
                    const pct =
                      session.totalQuestions > 0
                        ? Math.round((session.score / session.totalQuestions) * 100)
                        : 0
                    const schedule = formatScheduleParts(session.createdAt, locale)
                    const dateStr = `${schedule.date} ${schedule.time}`
                    return (
                      <button
                        key={session.sessionId}
                        className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/80 first:rounded-t-xl last:rounded-b-xl"
                        onClick={() => onSessionClick?.(session.sessionId)}
                      >
                        <span className="text-sm font-medium text-foreground tabular-nums">
                          {t('lecture_quiz_session_score', {
                            score: session.score,
                            total: session.totalQuestions,
                          })}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            ({pct}%)
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">{dateStr}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* チャット履歴（必要時のみアクセス） */}
        {chats.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {t('lecture_recent_chats_heading')}
            </p>
            <div className="divide-y divide-border">
              {chats.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => onChatClick?.(chat)}
                  className="flex w-full items-center gap-2.5 px-2 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:text-foreground"
                >
                  <MessageCircle className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{chat.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 下部スペーサー */}
      <div className="shrink-0 basis-8" />

      {/* コンテンツプレビューダイアログ */}
      <ContentPreviewDialog
        open={previewContent != null}
        onOpenChange={(open) => {
          if (!open) onClosePreview?.()
        }}
        title={previewContent?.title ?? ''}
        description={previewContent?.description}
        preview={previewContent?.preview}
        openAction={previewContent?.openAction}
        actions={previewContent?.actions}
        secondaryAction={previewContent?.secondaryAction}
        onAddToContext={onAddToContext}
        onOpen={onOpen}
      />
    </div>
  )
}
