import type { ReactNode } from 'react'
import { Fragment, Suspense, useCallback, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { Download, ExternalLink, FolderOpen, ZoomIn, ZoomOut } from 'lucide-react'
import { MaterialScreen } from '@/components/screen/material/material-screen'
import { PageCount } from '@/components/screen/_shared/page-count'
import { CitationPreviewDialog } from '@/components/screen/_shared/citation-preview-dialog'
import { Button } from '@/components/ui/button'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import ErrorCard from '@/components/ErrorCard'
import ErrorFallback from '@/components/ErrorFallback'
import { useApi } from '@/lib/api-context'
import type { ChatMessageItem } from '@/features/chat'
import {
  hydrateThreadFromServer,
  useChatStream,
  useChatStore,
  useInstructorQuestionFlow,
  useMessageFeedback,
  mergeInstructorQuestionMarkers,
  toChatMessageItemFromServer,
  toChatMessageItemFromStore,
  toOperationError,
  toStreamingStatus,
  useRenameThread,
  useScopeCourseDetail,
} from '@/features/chat'
import type { ContextReference, ScopeRef } from '@/features/context'
import { useLayoutStore } from '@/stores/layoutStore'
import { useThemeStore } from '@/stores/themeStore'
import {
  buildColabUrl,
  MaterialFullViewer,
  MY_DRIVE_URL,
  useColabOpenedStore,
  useMaterialLastPageStore,
} from '@/features/course'
import { useTranslation } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { useFireOnce } from '@/lib/useFireOnce'
import { materialDownloadFileName, selectedMaterialDocument } from '@/lib/material-document'

/** ヘッダーのアイコンリンク（新規タブ、tooltip つき）。導線が複数並ぶときに使う。 */
function HeaderIconLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
        >
          {icon}
        </a>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

// requestToken を捨てると、SSE 確定前の送信中スレッドを再描画できない。
type ActiveThread =
  | { kind: 'provisional'; requestToken: string }
  | { kind: 'confirmed'; id: string }

/** ヘッダのピル内に、区切り線を挟みながらアクション群を並べる（中身の無いグループは詰める） */
function joinHeaderActions(...groups: ReactNode[]) {
  const present = groups.filter(Boolean)
  if (present.length === 0) return undefined
  return (
    <>
      {present.map((group, index) => (
        <Fragment key={index}>
          {index > 0 && <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />}
          {group}
        </Fragment>
      ))}
    </>
  )
}

function MaterialContent({ courseSlug, materialId }: { courseSlug: string; materialId: string }) {
  const t = useTranslation()
  const navigate = useNavigate()
  const $api = useApi()
  const [inputValue, setInputValue] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1.0)
  const [activeThread, setActiveThread] = useState<ActiveThread | null>(null)
  // 仮 ID と実 ID を別の変数へ分けると、ストアと SSE の参照先が一致しない。
  const threadId =
    activeThread === null
      ? null
      : activeThread.kind === 'provisional'
        ? activeThread.requestToken
        : activeThread.id
  const confirmedThreadId = activeThread?.kind === 'confirmed' ? activeThread.id : null
  const [previewSource, setPreviewSource] = useState<CitationSourceItem | null>(null)
  const { chatOpen, toggleChat } = useLayoutStore()
  const theme = useThemeStore((s) => s.theme)
  const colabOpened = useColabOpenedStore((s) => s.openedMaterialIds[materialId] === true)
  const markColabOpened = useColabOpenedStore((s) => s.markColabOpened)
  const setLastPage = useMaterialLastPageStore((s) => s.setLastPage)
  const { sendMessage, isLoading, error } = useChatStream(threadId ?? undefined)
  const renameThread = useRenameThread()

  // スレッド一覧（同じ講義スコープでフィルタ）。全件は不要なため、API上限のlimit=50を指定する。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })

  const { data: material } = $api.useSuspenseQuery(
    'get',
    '/v1/materials/{material_id}',
    { params: { path: { material_id: materialId } } },
    { staleTime: 3 * 60 * 1000 }
  )

  // 表示中のドキュメント。言語設定の変更で別の版へ解決され直すことがあるため、ビューアの状態・
  // 最後に見ていた位置は教材ではなくドキュメントごとに持つ（版が違えばページ構成も違う）。
  // document を返さない旧サーバーでは、従来どおり教材 ID で扱う。
  const selected = selectedMaterialDocument(material)
  const viewerKey = selected.id ?? materialId
  const [viewedKey, setViewedKey] = useState(viewerKey)
  const initialPage = useMaterialLastPageStore((s) => s.lastPageByMaterialId[viewerKey])

  // 教材・ドキュメントごとの状態。effect でリセットすると前の版のページ表示・zoom が 1 フレーム残る。
  if (viewerKey !== viewedKey) {
    setViewedKey(viewerKey)
    setCurrentPage(1)
    setTotalPages(null)
    setZoom(1.0)
  }

  // material_view イベント: visible かつ content_url かつ course_slug がある場合のみ送信
  // resetKey に material.id を渡すことで、SPA 内で別教材へ遷移して同一
  // MaterialPage instance が再利用されたケースでも各教材ごとに 1 回送信される
  const resolvedCourseSlug = material?.course_slug ?? courseSlug
  const canTrackView =
    !!material && material.visible !== false && !!material.content_url && !!resolvedCourseSlug
  useFireOnce(
    canTrackView,
    () => {
      if (!material || !resolvedCourseSlug) return
      trackEvent('material_view', {
        screen_name: 'material_detail',
        material_id: material.id,
        material_title: selected.title,
        course_slug: resolvedCourseSlug,
        ...(material.lecture_slug ? { lecture_slug: material.lecture_slug } : {}),
        document_type: 'file',
      })
    },
    material?.id
  )

  // 同じスコープに紐づくチャット一覧
  // 講義教材 → 同じ講義スコープ、コース教材 → 同じコーススコープ
  const lectureSlug = material?.lecture_slug
  const scopedChats = useMemo(() => {
    const threads = threadsData?.threads ?? []
    return threads
      .filter((t) => {
        const scope = t.scope
        if (
          typeof scope !== 'object' ||
          scope === null ||
          !('type' in scope) ||
          !('course_slug' in scope)
        )
          return false
        if (scope.course_slug !== courseSlug) return false
        if (lectureSlug) {
          return 'lecture_slug' in scope && scope.lecture_slug === lectureSlug
        }
        return scope.type === 'course'
      })
      .map((t) => ({ id: t.id, title: t.title }))
  }, [threadsData, courseSlug, lectureSlug])

  // ローカルで選択中のスレッドのメッセージを取得
  const thread = useChatStore((s) => (threadId ? s.threads.get(threadId) : undefined))

  // サーバー再取得を外すと、画面外で追加された講師回答が反映されない。
  const { data: serverThread } = $api.useQuery(
    'get',
    '/v1/threads/{thread_id}',
    { params: { path: { thread_id: confirmedThreadId! } } },
    { enabled: !!confirmedThreadId, staleTime: 30_000 }
  )

  // slug のままだと、講師への質問の送信先がユーザー向けのコース・講義名で表示されない。
  const { data: courseDetail } = useScopeCourseDetail(courseSlug)
  const { data: lectureDetail } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}',
    { params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug! } } },
    { enabled: !!lectureSlug }
  )

  // 教材の所属先以外を scope にすると、教材ページのチャットが別の履歴へ混ざる。
  const scope = useMemo<ScopeRef>(
    () =>
      lectureSlug
        ? {
            type: 'lecture',
            courseSlug,
            lectureSlug,
            label: lectureDetail?.title ?? lectureSlug,
          }
        : { type: 'course', courseSlug, label: courseDetail?.title ?? courseSlug },
    [courseSlug, lectureSlug, lectureDetail?.title, courseDetail?.title]
  )

  const ensureStoreThread = useCallback(() => {
    if (threadId && serverThread) hydrateThreadFromServer(threadId, serverThread)
  }, [threadId, serverThread])

  const { handleFeedback, pendingFeedbackMessageIds, feedbackError, dismissFeedbackError } =
    useMessageFeedback({ threadId: threadId ?? undefined, ensureStoreThread })

  const {
    instructorQuestions,
    instructorQuestion,
    instructorQuestionDetail,
    clearDetailSelection,
    errorDialogMessage,
    dismissErrorDialog,
  } = useInstructorQuestionFlow({
    threadId: threadId ?? undefined,
    scope,
    scopeLabel: scope.label,
    serverInstructorQuestions: serverThread?.instructor_questions,
    ensureStoreThread,
  })

  const messages = useMemo<ChatMessageItem[]>(() => {
    // serverThread を使わないと、ストア復元前のメッセージが空になる。
    const base: { ts: number; item: ChatMessageItem }[] = thread?.messages?.length
      ? thread.messages.map((m) => ({ ts: m.timestamp, item: toChatMessageItemFromStore(m) }))
      : (serverThread?.messages ?? []).map((m) => ({
          ts: new Date(m.sent_at).getTime(),
          item: toChatMessageItemFromServer(m),
        }))
    return mergeInstructorQuestionMarkers(base, instructorQuestions)
  }, [thread?.messages, serverThread?.messages, instructorQuestions])

  const handleSubmit = (text: string) => {
    // ストア未復元のまま送信すると既存スレッドへの追記が新規作成になる。
    ensureStoreThread()
    // scope.type を送ると教材ページ起点の analytics 集計が壊れる。
    const scopeType = 'material' as const
    // references を別々に作ると、送信内容と analytics の添付数がずれる。
    const references: ContextReference[] = []
    const requestToken = sendMessage(text, {
      threadId: threadId ?? undefined,
      scope: lectureSlug
        ? {
            type: 'lecture',
            courseSlug,
            lectureSlug,
            label: selected.title,
          }
        : {
            type: 'course',
            courseSlug,
            label: selected.title,
          },
      references,
      onThreadConfirmed: (realThreadId) => setActiveThread({ kind: 'confirmed', id: realThreadId }),
    })
    // chat_message_send: クリック時即送信（SSE 確定前）
    if (threadId) {
      trackEvent('chat_message_send', {
        screen_name: 'material_detail',
        thread_kind: 'existing',
        thread_id: threadId,
        scope_type: scopeType,
        course_slug: courseSlug,
        ...(lectureSlug ? { lecture_slug: lectureSlug } : {}),
        attached_material_count: references.length,
        message_length: text.length,
      })
    } else {
      trackEvent('chat_message_send', {
        screen_name: 'material_detail',
        thread_kind: 'new',
        thread_correlation_id: requestToken,
        scope_type: scopeType,
        course_slug: courseSlug,
        ...(lectureSlug ? { lecture_slug: lectureSlug } : {}),
        attached_material_count: references.length,
        message_length: text.length,
      })
    }
    if (!threadId) setActiveThread({ kind: 'provisional', requestToken })
    setInputValue('')
  }

  const contentUrl = material?.content_url ?? null

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    setLastPage(viewerKey, page)
  }

  // 講義詳細ページのカードからの DL だけを計測すると、ここからの DL がまるごと
  // 抜け落ちて「ダウンロード率」の分母に使えなくなるため、同じイベントを送る
  const handleDownloadClick = () => {
    trackEvent('material_download', {
      screen_name: 'material_detail',
      material_id: material.id,
      material_title: selected.title,
      ...(resolvedCourseSlug ? { course_slug: resolvedCourseSlug } : {}),
      ...(material.lecture_slug ? { lecture_slug: material.lecture_slug } : {}),
    })
  }

  const downloadAction =
    material.downloadable && contentUrl ? (
      <a
        href={contentUrl}
        // 保存名は表示中のドキュメントのタイトル由来。content_url は同じ版のファイルを指す
        download={materialDownloadFileName(selected.title, material.file_type ?? null) || true}
        onClick={handleDownloadClick}
        className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
        aria-label={t('material_download_aria')}
      >
        <Download className="size-4" />
      </a>
    ) : null

  // Colab 連携済みノートブック教材の遷移導線。google_drive_file_id は BE 側でノートブックに
  // のみ設定されるため、存在判定だけで足りる。
  const colabUrl = material.google_drive_file_id
    ? buildColabUrl(material.google_drive_file_id)
    : null

  // 導線が「Colab で開く」1つだけの間はラベル付きの独立ボタン。クリックで遷移を記録する。
  const colabStandaloneAction =
    colabUrl && !colabOpened ? (
      <Button variant="outline" size="sm" asChild>
        <a
          href={colabUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => markColabOpened(materialId)}
        >
          <ExternalLink className="size-4" />
          {t('material_open_in_colab')}
        </a>
      </Button>
    ) : undefined

  // Colab 遷移後は「マイドライブを開く」が加わるので、ヘッダーにアイコン2つ（tooltip）で並べる。
  const colabHeaderLinks =
    colabUrl && colabOpened ? (
      <>
        <HeaderIconLink
          href={colabUrl}
          label={t('material_open_in_colab')}
          icon={<ExternalLink className="size-4" />}
        />
        <HeaderIconLink
          href={MY_DRIVE_URL}
          label={t('material_open_google_drive')}
          icon={<FolderOpen className="size-4" />}
        />
      </>
    ) : null

  // ページ表示（read-only）と zoom は総ページ数を通知する PDF のみ。zoom は 0.25〜4.0 の 0.25 刻み。
  const viewerActions =
    totalPages != null ? (
      <>
        <PageCount
          currentPage={currentPage}
          totalPages={totalPages}
          className="whitespace-nowrap"
        />
        <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />
        <button
          onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}
          disabled={zoom <= 0.25}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground disabled:opacity-30 tap-target"
          aria-label={t('material_zoom_out')}
        >
          <ZoomOut className="size-4" />
        </button>
        <span className="text-xs tabular-nums text-secondary-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
          disabled={zoom >= 4}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground disabled:opacity-30 tap-target"
          aria-label={t('material_zoom_in')}
        >
          <ZoomIn className="size-4" />
        </button>
      </>
    ) : null

  const unavailable = (
    <div className="flex h-full items-center justify-center">
      <p className="text-sm text-muted-foreground">{t('material_unavailable_content')}</p>
    </div>
  )

  // 非公開教材は受講生に 404 として表示する（ロール認証未導入のため API は 200 を返す）
  // NOTE: React hooks より後に配置すること（hooks の呼び出し順序を安定させるため）
  if (material.visible === false) {
    return <ErrorCard message={t('material_not_found_message')} />
  }

  return (
    <>
      <MaterialScreen
        onClose={() => navigate(-1)}
        headerActions={joinHeaderActions(viewerActions, downloadAction, colabHeaderLinks)}
        headerStandaloneActions={colabStandaloneAction}
        chatPanelOpen={chatOpen}
        onToggleChatPanel={toggleChat}
        messages={messages}
        isLoading={isLoading}
        error={error}
        operationError={toOperationError(
          { message: errorDialogMessage, onDismiss: dismissErrorDialog },
          { message: feedbackError, onDismiss: dismissFeedbackError }
        )}
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSubmit={handleSubmit}
        onCitationClick={setPreviewSource}
        onFeedback={handleFeedback}
        pendingFeedbackMessageIds={pendingFeedbackMessageIds}
        // 仮 ID のスレッドはサーバーに無いので、講師への質問を渡さない。
        instructorQuestion={activeThread?.kind === 'provisional' ? undefined : instructorQuestion}
        instructorQuestionDetail={instructorQuestionDetail}
        streamingStatus={toStreamingStatus(thread)}
        // 詳細選択を残すとチャット切替後も前の詳細パネルが開き続ける。
        onNewChat={() => {
          setActiveThread(null)
          clearDetailSelection()
        }}
        chats={scopedChats.slice(0, 5)}
        allChats={scopedChats}
        onChatClick={(chat) => {
          setActiveThread({ kind: 'confirmed', id: chat.id })
          clearDetailSelection()
        }}
        onRenameChat={(chat, title) => renameThread(chat.id, title)}
      >
        {contentUrl ? (
          <ErrorBoundary resetKeys={[viewerKey]} fallback={unavailable}>
            <MaterialFullViewer
              // key を外すと教材・ドキュメントの切替時に initialPage が読み直されない。
              key={viewerKey}
              url={contentUrl}
              revisedAt={selected.revisedAt}
              onPageChange={handlePageChange}
              onLoadSuccess={setTotalPages}
              theme={theme}
              zoom={zoom}
              initialPage={initialPage}
            />
          </ErrorBoundary>
        ) : (
          unavailable
        )}
      </MaterialScreen>

      <CitationPreviewDialog source={previewSource} onClose={() => setPreviewSource(null)} />
    </>
  )
}

export default function MaterialPage() {
  const t = useTranslation()
  const { courseSlug, materialId } = useParams<{
    courseSlug: string
    materialId: string
  }>()

  if (!courseSlug || !materialId) return null

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">
            {t('common_loading')}
          </div>
        }
      >
        <MaterialContent courseSlug={courseSlug} materialId={materialId} />
      </Suspense>
    </ErrorBoundary>
  )
}
