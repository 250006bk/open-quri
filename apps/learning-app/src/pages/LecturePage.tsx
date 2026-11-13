import { Suspense, useMemo, useState } from 'react'
import { useSuspenseQueries } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import {
  LectureScreen,
  type MaterialItem,
  type QuizSummary,
} from '@/components/screen/lecture/lecture-screen'
import ErrorFallback from '@/components/ErrorFallback'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { useApi } from '@/lib/api-context'
import { useChatStream, useRenameThread } from '@/features/chat'
import { toMaterialReference, type ContextReference } from '@/features/context'
import { useMaterialDownloadQueue } from '@/features/course'
import { isMaterialCardLayoutEnabled } from '@/lib/materialCardLayoutFlag'
import { useRecommendedQuestions } from '@/features/recommendations'
import { fileTypeLabel } from '@/lib/file-type-label'
import { selectedMaterialDocument } from '@/lib/material-document'
import { useTranslation } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { resolveTopicName } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'
import {
  MATERIAL_COVER_POLL_INTERVAL_MS,
  shouldPollMaterialCovers,
  useRefreshMaterialCoversOnError,
} from '@/lib/material-cover-refresh'

function LectureContent({ courseSlug, lectureSlug }: { courseSlug: string; lectureSlug: string }) {
  const t = useTranslation()
  const navigate = useNavigate()
  const $api = useApi()
  const { sendMessage } = useChatStream()
  const renameThread = useRenameThread()
  const locale = useLocaleStore((s) => s.locale)
  const [attachedContexts, setAttachedContexts] = useState<PromptInputContextItem[]>([])

  const { questions: recommendedQuestions } = useRecommendedQuestions({ courseSlug, lectureSlug })
  // 相互依存のない 3 クエリを並列 fetch する。$api.useSuspenseQuery を並べると
  // 先頭の suspend で後続の fetch が始まらず直列 waterfall になるため 1 hook に集約
  const [{ data: course }, { data: lecture }, { data: materialsData, refetch: refetchMaterials }] =
    useSuspenseQueries({
      queries: [
        $api.queryOptions('get', '/v1/courses/{course_slug}', {
          params: { path: { course_slug: courseSlug } },
        }),
        $api.queryOptions('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}', {
          params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug } },
        }),
        $api.queryOptions(
          'get',
          '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials',
          {
            params: {
              path: { course_slug: courseSlug, lecture_slug: lectureSlug },
              query: { visible: true },
            },
          },
          {
            refetchInterval: (query) =>
              shouldPollMaterialCovers(query.state.data) ? MATERIAL_COVER_POLL_INTERVAL_MS : false,
          }
        ),
      ],
    })
  const {
    downloadStates,
    downloadErrorReasons,
    archiveDownload,
    downloadMaterials,
    downloadMaterialsAsArchive,
  } = useMaterialDownloadQueue({
    screenName: 'lecture_detail',
    courseSlug,
    lectureSlug,
    courseTitle: course.title,
    lectureTitle: lecture.title,
  })
  const refreshMaterialCoversOnError = useRefreshMaterialCoversOnError(
    refetchMaterials,
    `lecture:${courseSlug}/${lectureSlug}`
  )

  // コース単位で理解度チェックが無効なら quiz 系 API を呼ばない。backend が拒否するのは
  // 受験系（問題取得・回答送信）だけで、下の summary / my-sessions は過去の受験結果の
  // 閲覧なので無効コースでも 200 を返す。この画面での非表示はフロント側の判定で担保する。
  // quiz_disabled は optional なので、field を返さない旧 backend は有効として扱う
  const quizDisabled = course.quiz_disabled === true

  // この講義回の直近チャット履歴を出すのに全件は不要なため、API上限のlimit=50を指定する。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })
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
      (materialsData ?? []).map((m) => {
        // 一覧は 1 教材につき 1 件で、設定言語に応じて選ばれたドキュメントの値を表示する
        const selected = selectedMaterialDocument(m)
        return {
          id: m.id,
          documentId: selected.id,
          title: selected.title,
          documentType: m.document_type as 'file' | 'link',
          fileType: m.file_type ?? null,
          thumbnailUrl: m.thumbnail_url ?? null,
          description: fileTypeLabel(m.document_type, m.file_type, t),
          externalUrl: m.external_url ?? null,
          isIndexingSkipped: m.indexing_status === 'skipped',
          downloadable: m.downloadable,
        }
      }),
    [materialsData, t]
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
        const selected = selectedMaterialDocument(m)
        return {
          id: m.id,
          title: selected.title,
          // 添付した時点のドキュメントを参照へ固定するため、候補にも持たせる
          documentId: selected.id,
          description: parts.length > 0 ? parts.join('/') : undefined,
        }
      }),
    [materialsData]
  )

  const handleSubmit = (text: string) => {
    const references: ContextReference[] = attachedContexts.map(toMaterialReference)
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

  const handleMaterialClick = (material: MaterialItem) => {
    navigate(`/courses/${courseSlug}/materials/${material.id}`)
  }

  return (
    <LectureScreen
      title={lecture.title}
      titleLocale={lecture.title_locale}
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
      onSubmit={handleSubmit}
      onPromptSuggestionClick={handleSubmit}
      onChatClick={(chat) => navigate(`/chat/${chat.id}`)}
      onRenameChat={(chat, title) => renameThread(chat.id, title)}
      onQuizClick={() => navigate(`/courses/${courseSlug}/lectures/${lectureSlug}/quiz`)}
      onSessionClick={(sessionId) =>
        navigate(`/courses/${courseSlug}/lectures/${lectureSlug}/results/${sessionId}`)
      }
      onMaterialClick={handleMaterialClick}
      onLinkMaterialClick={handleLinkMaterialClick}
      downloadStates={downloadStates}
      downloadErrorReasons={downloadErrorReasons}
      archiveDownload={archiveDownload}
      onDownloadMaterials={downloadMaterials}
      onDownloadAllMaterials={downloadMaterialsAsArchive}
      onThumbnailError={refreshMaterialCoversOnError}
      materialCardLayout={isMaterialCardLayoutEnabled()}
    />
  )
}

export default function LecturePage() {
  const t = useTranslation()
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
