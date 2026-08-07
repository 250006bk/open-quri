import { Suspense, useState, useMemo } from 'react'
import { useSuspenseQueries } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { Loader2 } from 'lucide-react'
import {
  LectureScreen,
  type MaterialItem,
  type ContentPreview,
  type QuizSummary,
} from '@/components/screen/lecture/lecture-screen'
import ErrorFallback from '@/components/ErrorFallback'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { useApi } from '@/lib/api-context'
import { useChatStream } from '@/features/chat'
import type { ContextReference } from '@/features/context'
import {
  buildColabUrl,
  ColabActions,
  MaterialPreview,
  useColabOpenedStore,
  useMaterialDownloadQueue,
} from '@/features/course'
import { useRecommendedQuestions } from '@/features/recommendations'
import { supportsBulkDownload } from '@/lib/bulkDownloadSupport'
import { fileTypeLabel } from '@/lib/file-type-label'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { resolveTopicName } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'

function LectureContent({ courseSlug, lectureSlug }: { courseSlug: string; lectureSlug: string }) {
  const navigate = useNavigate()
  const $api = useApi()
  const { sendMessage } = useChatStream()
  const locale = useLocaleStore((s) => s.locale)
  const [previewContent, setPreviewContent] = useState<ContentPreview | null>(null)
  const [attachedContexts, setAttachedContexts] = useState<PromptInputContextItem[]>([])
  const [previewMaterial, setPreviewMaterial] = useState<MaterialItem | null>(null)

  const { questions: recommendedQuestions } = useRecommendedQuestions({ courseSlug, lectureSlug })
  const { downloadStates, downloadErrorReasons, downloadMaterials } = useMaterialDownloadQueue({
    screenName: 'lecture_detail',
    courseSlug,
    lectureSlug,
  })

  // 相互依存のない 3 クエリを並列 fetch する。$api.useSuspenseQuery を並べると
  // 先頭の suspend で後続の fetch が始まらず直列 waterfall になるため 1 hook に集約
  const [{ data: course }, { data: lecture }, { data: materialsData }] = useSuspenseQueries({
    queries: [
      $api.queryOptions('get', '/v1/courses/{course_slug}', {
        params: { path: { course_slug: courseSlug } },
      }),
      $api.queryOptions('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}', {
        params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug } },
      }),
      $api.queryOptions('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials', {
        params: {
          path: { course_slug: courseSlug, lecture_slug: lectureSlug },
          query: { visible: true },
        },
      }),
    ],
  })

  // コース単位で理解度チェックが無効なら quiz 系 API を呼ばない。backend が拒否するのは
  // 受験系（問題取得・回答送信）だけで、下の summary / my-sessions は過去の受験結果の
  // 閲覧なので無効コースでも 200 を返す。この画面での非表示はフロント側の判定で担保する。
  // quiz_disabled は optional なので、field を返さない旧 backend は有効として扱う
  const quizDisabled = course.quiz_disabled === true

  const { data: threadsData } = $api.useQuery('get', '/v1/threads')
  const { data: summaryData } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary',
    { params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug } } },
    { enabled: !quizDisabled }
  )
  const { data: sessionsData } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/my-sessions',
    { params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug } } },
    { enabled: !quizDisabled }
  )

  // 教材一覧をマッピング
  const materials: MaterialItem[] = useMemo(
    () =>
      (materialsData ?? []).map((m) => ({
        id: m.id,
        title: m.title,
        documentType: m.document_type as 'file' | 'link',
        description: fileTypeLabel(m.document_type, m.file_type),
        externalUrl: m.external_url ?? null,
        googleDriveFileId: m.google_drive_file_id ?? null,
        isIndexingSkipped: m.indexing_status === 'skipped',
        downloadable: m.downloadable,
      })),
    [materialsData]
  )

  // 受験サマリをマッピング（未受験または取得失敗時は null）
  const quizSummary: QuizSummary | null = useMemo(() => {
    if (!summaryData) return null
    return {
      bestScore: summaryData.best_score ?? 0,
      bestTotal: summaryData.best_total_questions ?? 0,
      attemptCount: summaryData.attempt_count,
      topics: (summaryData.topic_scores ?? []).flatMap((ts) => {
        const name = resolveTopicName(ts.names, locale, ts.topic_slug)
        if (name === null) return []
        return [{ slug: ts.topic_slug, name, correct: ts.correct_count, total: ts.total_count }]
      }),
    }
  }, [summaryData, locale])

  const quizSessions = useMemo(
    () =>
      (sessionsData ?? []).map((s) => ({
        sessionId: s.session_id,
        score: s.score,
        totalQuestions: s.total_questions,
        createdAt: s.created_at,
      })),
    [sessionsData]
  )

  // APIレスポンスの is_quiz_available フラグを使用
  const isQuizAvailable = lecture.is_quiz_available

  // 講義スコープでフィルタリングしたチャット履歴
  const chats = useMemo(
    () =>
      (threadsData?.threads ?? [])
        .filter(
          (t) =>
            (
              t as {
                scope?: { type?: string; course_slug?: string; lecture_slug?: string }
              }
            ).scope?.type === 'lecture' &&
            (
              t as {
                scope?: { type?: string; course_slug?: string; lecture_slug?: string }
              }
            ).scope?.course_slug === courseSlug &&
            (
              t as {
                scope?: { type?: string; course_slug?: string; lecture_slug?: string }
              }
            ).scope?.lecture_slug === lectureSlug
        )
        .slice(0, 5)
        .map((t) => ({ id: t.id, title: t.title })),
    [threadsData, courseSlug, lectureSlug]
  )

  // 教材からコンテキスト候補を生成（description にコース名/講義名を表示）
  const availableContexts = useMemo(
    () =>
      (materialsData ?? []).map((m) => {
        const parts = [m.course_title, m.lecture_title].filter(Boolean)
        return {
          id: m.id,
          title: m.title,
          description: parts.length > 0 ? parts.join('/') : undefined,
        }
      }),
    [materialsData]
  )

  const handleSubmit = (text: string) => {
    const references: ContextReference[] = attachedContexts.map((c) => ({
      type: 'material',
      materialId: c.id,
      label: c.title,
    }))
    const requestToken = sendMessage(text, {
      scope: {
        type: 'lecture',
        courseSlug,
        lectureSlug,
        label: lecture.title,
      },
      references,
    })
    // chat_message_send: 講義詳細からの送信は常に新規スレッド
    trackEvent('chat_message_send', {
      screen_name: 'lecture_detail',
      thread_kind: 'new',
      thread_correlation_id: requestToken,
      scope_type: 'lecture',
      course_slug: courseSlug,
      lecture_slug: lectureSlug,
      attached_material_count: references.length,
      message_length: text.length,
    })
    navigate(`/chat/${requestToken}`)
  }

  const handleLinkMaterialClick = (material: MaterialItem) => {
    trackEvent('material_link_open', {
      screen_name: 'lecture_detail',
      material_id: material.id,
      material_title: material.title,
      course_slug: courseSlug,
      lecture_slug: lectureSlug,
      document_type: 'link',
    })
  }

  // LinkDocument は LectureScreen 内で anchor として描画されるため、
  // ここに到達する material は documentType='file' のみ
  const handleMaterialClick = (material: MaterialItem) => {
    setPreviewMaterial(material)
    setPreviewContent({
      title: material.title,
      description: material.description,
      openAction: 'fullscreen',
    })
  }

  const previewNode =
    previewMaterial?.documentType === 'file' ? (
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <MaterialPreview materialId={previewMaterial.id} screenName="lecture_detail" />
      </Suspense>
    ) : undefined

  // Colab 連携済みノートブック教材は「全画面で見る」の左に Colab 導線を足す。
  // google_drive_file_id は BE 側でノートブックにのみ設定されるため、存在判定だけで足りる。
  const openedMaterialIds = useColabOpenedStore((s) => s.openedMaterialIds)
  const markColabOpened = useColabOpenedStore((s) => s.markColabOpened)
  const colabSecondaryAction =
    previewMaterial?.googleDriveFileId != null ? (
      <ColabActions
        colabUrl={buildColabUrl(previewMaterial.googleDriveFileId)}
        colabOpened={openedMaterialIds[previewMaterial.id] === true}
        onOpenColab={() => markColabOpened(previewMaterial.id)}
      />
    ) : undefined

  const currentPreviewContent =
    previewContent != null
      ? {
          ...previewContent,
          ...(previewNode != null ? { preview: previewNode } : {}),
          ...(colabSecondaryAction != null ? { secondaryAction: colabSecondaryAction } : {}),
        }
      : null

  const handleAddToContext = () => {
    if (previewMaterial) {
      const already = attachedContexts.some((c) => c.id === previewMaterial.id)
      if (!already) {
        setAttachedContexts((prev) => [
          ...prev,
          { id: previewMaterial.id, title: previewMaterial.title },
        ])
      }
    }
    setPreviewContent(null)
    setPreviewMaterial(null)
  }

  return (
    <LectureScreen
      title={lecture.title}
      promptSuggestions={recommendedQuestions}
      materials={materials}
      quizSummary={quizSummary}
      quizSessions={quizSessions}
      isQuizAvailable={isQuizAvailable}
      isQuizDisabled={quizDisabled}
      chats={chats}
      attachedContexts={attachedContexts}
      availableContexts={availableContexts}
      onAttachContext={(item) => setAttachedContexts((prev) => [...prev, item])}
      onDetachContext={(id) => setAttachedContexts((prev) => prev.filter((c) => c.id !== id))}
      previewContent={currentPreviewContent}
      onSubmit={handleSubmit}
      onPromptSuggestionClick={handleSubmit}
      onChatClick={(chat) => navigate(`/chat/${chat.id}`)}
      onQuizClick={() => navigate(`/courses/${courseSlug}/lectures/${lectureSlug}/quiz`)}
      onSessionClick={(sessionId) =>
        navigate(`/courses/${courseSlug}/lectures/${lectureSlug}/results/${sessionId}`)
      }
      onMaterialClick={handleMaterialClick}
      onLinkMaterialClick={handleLinkMaterialClick}
      downloadStates={downloadStates}
      downloadErrorReasons={downloadErrorReasons}
      onDownloadMaterials={downloadMaterials}
      supportsBulkDownload={supportsBulkDownload()}
      onClosePreview={() => {
        setPreviewContent(null)
        setPreviewMaterial(null)
      }}
      onAddToContext={handleAddToContext}
      onOpen={() => {
        if (previewMaterial) {
          navigate(`/courses/${courseSlug}/materials/${previewMaterial.id}`)
        }
      }}
    />
  )
}

export default function LecturePage() {
  const { courseSlug, lectureSlug } = useParams<{
    courseSlug: string
    lectureSlug: string
  }>()

  if (!courseSlug || !lectureSlug) return null

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('common_loading')}
          </div>
        }
      >
        <LectureContent courseSlug={courseSlug} lectureSlug={lectureSlug} />
      </Suspense>
    </ErrorBoundary>
  )
}
