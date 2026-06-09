import { Suspense, useState, useMemo, useCallback, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { MaterialScreen } from '@/components/screen/material/material-screen'
import ErrorCard from '@/components/ErrorCard'
import ErrorFallback from '@/components/ErrorFallback'
import { useApi } from '@/lib/api-context'
import { useChatStream, useChatStore } from '@/features/chat'
import type { ContextReference } from '@/features/context'
import { useLayoutStore } from '@/stores/layoutStore'
import { useThemeStore } from '@/stores/themeStore'
import { MaterialFullViewer } from '@/features/course'
import type { FitMode } from '@/features/course'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { useFireOnce } from '@/lib/useFireOnce'

function MaterialContent({ courseSlug, materialId }: { courseSlug: string; materialId: string }) {
  const navigate = useNavigate()
  const $api = useApi()
  const [inputValue, setInputValue] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState<number | null>(null)
  const [fitMode, setFitMode] = useState<FitMode>('width')
  const [pageFits, setPageFits] = useState(true)
  const [threadId, setThreadId] = useState<string | null>(null)
  const { chatOpen, toggleChat } = useLayoutStore()
  const theme = useThemeStore((s) => s.theme)
  // モバイル（< 1024px）ではタッチでページ送りできるようタップ領域を有効化する
  const isDesktop = useIsDesktop()
  const { sendMessage, isLoading, error, selectThread } = useChatStream(threadId ?? undefined)

  const goToPrevPage = useCallback(() => {
    setCurrentPage((p) => Math.max(1, p - 1))
  }, [])

  const goToNextPage = useCallback(() => {
    setCurrentPage((p) => (totalPages != null ? Math.min(totalPages, p + 1) : p))
  }, [totalPages])

  // キーボードでのページ送り
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goToPrevPage()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        goToNextPage()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [goToPrevPage, goToNextPage])

  // スレッド一覧（同じ講義スコープでフィルタ）
  const { data: threadsData } = $api.useQuery('get', '/v1/threads')

  const { data: material } = $api.useSuspenseQuery(
    'get',
    '/v1/materials/{material_id}',
    { params: { path: { material_id: materialId } } },
    { staleTime: 3 * 60 * 1000 }
  )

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
        material_title: material.title,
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
  const messages = useMemo(
    () =>
      (thread?.messages ?? []).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
      })),
    [thread?.messages]
  )

  const handleSubmit = (text: string) => {
    // sendMessage に渡す scope は backend 都合で講義 or コーススコープを使うが、
    // analytics の scope_type は「教材ページ起点」を表す 'material' を送る (spec)
    const scopeType = 'material' as const
    // sendMessage と trackEvent の両方で同じ references を参照する。
    // 将来「閲覧中の教材を自動でコンテキスト添付」等の変更が入った時に、
    // sendMessage 側だけ更新して analytics 側を取りこぼす事故を避ける。
    const references: ContextReference[] = []
    const requestToken = sendMessage(text, {
      threadId: threadId ?? undefined,
      scope: lectureSlug
        ? {
            type: 'lecture',
            courseSlug,
            lectureSlug,
            label: material?.title ?? '',
          }
        : {
            type: 'course',
            courseSlug,
            label: material?.title ?? '',
          },
      references,
      // requestToken は仮ID。サーバーから thread_id が返ったら onThreadConfirmed で上書きされる
      onThreadConfirmed: (realThreadId) => setThreadId(realThreadId),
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
    if (!threadId) setThreadId(requestToken)
    setInputValue('')
  }

  const contentUrl = material?.content_url ?? null

  const paginationActions =
    totalPages != null ? (
      <>
        <button
          onClick={goToPrevPage}
          disabled={currentPage <= 1}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target disabled:opacity-30"
          aria-label={t('material_page_prev')}
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="whitespace-nowrap text-xs tabular-nums text-secondary-foreground">
          {currentPage} / {totalPages}
        </span>
        <button
          onClick={goToNextPage}
          disabled={currentPage >= totalPages}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target disabled:opacity-30"
          aria-label={t('material_page_next')}
        >
          <ChevronRight className="size-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />
        <button
          onClick={() => setFitMode((curMode) => (curMode === 'width' ? 'height' : 'width'))}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
          aria-label={pageFits ? t('material_zoom_in') : t('material_zoom_out')}
          title={pageFits ? t('material_zoom_in') : t('material_zoom_out')}
        >
          {pageFits ? <ZoomIn className="size-4" /> : <ZoomOut className="size-4" />}
        </button>
      </>
    ) : null

  const downloadAction =
    material.downloadable && contentUrl ? (
      <a
        href={contentUrl}
        download
        className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
        aria-label={t('material_download_aria')}
      >
        <Download className="size-4" />
      </a>
    ) : null

  const headerActions =
    paginationActions || downloadAction ? (
      <>
        {paginationActions}
        {paginationActions && downloadAction && (
          <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />
        )}
        {downloadAction}
      </>
    ) : undefined

  // 非公開教材は受講生に 404 として表示する（ロール認証未導入のため API は 200 を返す）
  // NOTE: React hooks より後に配置すること（hooks の呼び出し順序を安定させるため）
  if (material.visible === false) {
    return <ErrorCard message={t('material_not_found_message')} />
  }

  return (
    <MaterialScreen
      title={material?.title}
      onClose={() => navigate(-1)}
      headerActions={headerActions}
      chatPanelOpen={chatOpen}
      onToggleChatPanel={toggleChat}
      messages={messages}
      isLoading={isLoading}
      error={error}
      inputValue={inputValue}
      onInputChange={setInputValue}
      onSubmit={handleSubmit}
      onNewChat={() => setThreadId(null)}
      chats={scopedChats.slice(0, 5)}
      allChats={scopedChats}
      onChatClick={(chat) => {
        selectThread(chat.id)
        setThreadId(chat.id)
      }}
    >
      {contentUrl ? (
        <MaterialFullViewer
          url={contentUrl}
          revisedAt={material?.revised_at}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          totalPages={totalPages ?? undefined}
          onLoadSuccess={setTotalPages}
          fitMode={fitMode}
          onFitStatusChange={setPageFits}
          onSuggestFitMode={setFitMode}
          theme={theme}
          tapNavigation={!isDesktop}
        />
      ) : (
        <div className="flex h-full items-center justify-center">
          <p className="text-sm text-muted-foreground">{t('material_unavailable_content')}</p>
        </div>
      )}
    </MaterialScreen>
  )
}

export default function MaterialPage() {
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
