import type { ReactNode } from 'react'
import { Suspense, useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { Download, ExternalLink, FolderOpen, ZoomIn, ZoomOut } from 'lucide-react'
import { MaterialScreen } from '@/components/screen/material/material-screen'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import ErrorCard from '@/components/ErrorCard'
import ErrorFallback from '@/components/ErrorFallback'
import { useApi } from '@/lib/api-context'
import { useChatStream, useChatStore } from '@/features/chat'
import type { ContextReference } from '@/features/context'
import { useLayoutStore } from '@/stores/layoutStore'
import { useThemeStore } from '@/stores/themeStore'
import {
  buildColabUrl,
  MaterialFullViewer,
  MY_DRIVE_URL,
  useColabOpenedStore,
  useMaterialLastPageStore,
} from '@/features/course'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { useFireOnce } from '@/lib/useFireOnce'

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

function MaterialContent({ courseSlug, materialId }: { courseSlug: string; materialId: string }) {
  const navigate = useNavigate()
  const $api = useApi()
  const [inputValue, setInputValue] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1.0)
  const [threadId, setThreadId] = useState<string | null>(null)
  const { chatOpen, toggleChat } = useLayoutStore()
  const theme = useThemeStore((s) => s.theme)
  const colabOpened = useColabOpenedStore((s) => s.openedMaterialIds[materialId] === true)
  const markColabOpened = useColabOpenedStore((s) => s.markColabOpened)
  const setLastPage = useMaterialLastPageStore((s) => s.setLastPage)
  // 前回この教材で最後に見ていたページ。localStorage 由来のため実行時には型に反する値
  // （0 以下・小数・文字列）も入り得るが、値の検証は PdfViewer の initialPage 公開契約
  // （2 以上の整数のみ復元・それ以外は 1 ページ目から）が担うため、ここでは生のまま渡す。
  const initialPage = useMaterialLastPageStore((s) => s.lastPageByMaterialId[materialId])
  // IO が観測した現在ページ: ヘッダの n/total 表示の更新と「最後に見ていたページ」の
  // 保存を同時に行う（issue #1211）
  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    setLastPage(materialId, page)
  }
  const { sendMessage, isLoading, error, selectThread } = useChatStream(threadId ?? undefined)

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

  // ヘッダアクション: n/total 表示（read-only）+ zoom + download
  const pageIndicator =
    totalPages != null ? (
      <span className="whitespace-nowrap text-xs tabular-nums text-secondary-foreground">
        {currentPage} / {totalPages}
      </span>
    ) : null

  // zoom コントロール: 0.25〜4.0（25%〜400%）、0.25 刻み
  const zoomControls =
    totalPages != null ? (
      <>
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

  // 講義詳細ページのカードからの DL だけを計測すると、ここからの DL がまるごと
  // 抜け落ちて「ダウンロード率」の分母に使えなくなるため、同じイベントを送る
  const handleDownloadClick = () => {
    trackEvent('material_download', {
      screen_name: 'material_detail',
      material_id: material.id,
      material_title: material.title,
      ...(resolvedCourseSlug ? { course_slug: resolvedCourseSlug } : {}),
      ...(material.lecture_slug ? { lecture_slug: material.lecture_slug } : {}),
    })
  }

  const downloadAction =
    material.downloadable && contentUrl ? (
      <a
        href={contentUrl}
        download
        onClick={handleDownloadClick}
        className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
        aria-label={t('material_download_aria')}
      >
        <Download className="size-4" />
      </a>
    ) : null

  const baseHeaderActions =
    pageIndicator || zoomControls || downloadAction ? (
      <>
        {pageIndicator}
        {zoomControls}
        {zoomControls && downloadAction && (
          <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />
        )}
        {downloadAction}
      </>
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

  const headerActions =
    baseHeaderActions || colabHeaderLinks ? (
      <>
        {baseHeaderActions}
        {baseHeaderActions && colabHeaderLinks && (
          <div className="mx-1 h-4 w-px bg-secondary-foreground/30" />
        )}
        {colabHeaderLinks}
      </>
    ) : undefined

  // 非公開教材は受講生に 404 として表示する（ロール認証未導入のため API は 200 を返す）
  // NOTE: React hooks より後に配置すること（hooks の呼び出し順序を安定させるため）
  if (material.visible === false) {
    return <ErrorCard message={t('material_not_found_message')} />
  }

  return (
    <MaterialScreen
      onClose={() => navigate(-1)}
      headerActions={headerActions}
      headerStandaloneActions={colabStandaloneAction}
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
        <ErrorBoundary
          fallback={
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">{t('material_unavailable_content')}</p>
            </div>
          }
        >
          <MaterialFullViewer
            // viewer は mount 時点の initialPage で復元先を確定するため、SPA 内で別教材へ
            // 遷移したとき（同一 Route・同一インスタンス）は key で remount させないと
            // 遷移先教材の保存ページから復元されない
            key={materialId}
            url={contentUrl}
            revisedAt={material?.revised_at}
            onPageChange={handlePageChange}
            onLoadSuccess={setTotalPages}
            theme={theme}
            zoom={zoom}
            initialPage={initialPage}
          />
        </ErrorBoundary>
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
