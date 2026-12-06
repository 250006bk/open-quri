import { Suspense, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import {
  CourseScreen,
  type CourseMaterialItem,
  type CourseLectureItem,
} from '@/components/screen/course/course-screen'
import ErrorFallback from '@/components/ErrorFallback'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { useApi } from '@/lib/api-context'
import {
  useChatStream,
  useRenameThread,
  toMaterialReference,
  type ContextReference,
} from '@/features/chat'
import { isMaterialCardLayoutEnabled } from '@/lib/materialCardLayoutFlag'
import { useRecommendedQuestions } from '@/features/recommendations'
import { fileTypeLabel } from '@/lib/file-type-label'
import { displayedRevisedAt, selectedMaterialDocument } from '@/lib/material-document'
import { useTranslation } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { isCourseClosed } from '@/lib/course-closure'
import {
  MATERIAL_COVER_POLL_INTERVAL_MS,
  shouldPollMaterialCovers,
  useRefreshMaterialCoversOnError,
} from '@/lib/material-cover-refresh'

function CourseContent({ courseSlug }: { courseSlug: string }) {
  const t = useTranslation()
  const navigate = useNavigate()
  const $api = useApi()
  const { sendMessage } = useChatStream()
  const renameThread = useRenameThread()
  const [attachedContexts, setAttachedContexts] = useState<PromptInputContextItem[]>([])

  const { questions: recommendedQuestions } = useRecommendedQuestions({ courseSlug })

  const { data: course } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}', {
    params: { path: { course_slug: courseSlug } },
  })
  const { data: materialsData, refetch: refetchMaterials } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/materials',
    { params: { path: { course_slug: courseSlug }, query: { visible: true } } },
    {
      refetchInterval: (query) =>
        shouldPollMaterialCovers(query.state.data) ? MATERIAL_COVER_POLL_INTERVAL_MS : false,
    }
  )
  const refreshMaterialCoversOnError = useRefreshMaterialCoversOnError(
    refetchMaterials,
    `course:${courseSlug}`
  )
  const { data: lecturesData } = $api.useQuery('get', '/v1/courses/{course_slug}/lectures', {
    params: { path: { course_slug: courseSlug } },
  })
  // このコースの直近チャット履歴を出すのに全件は不要なため、API上限のlimit=50を指定する。
  const { data: threadsData } = $api.useQuery('get', '/v1/threads', {
    params: { query: { limit: 50 } },
  })

  // 講義一覧をマッピング
  const lectures: CourseLectureItem[] = useMemo(
    () =>
      (lecturesData ?? []).map((l) => ({
        slug: l.slug,
        title: l.title,
        titleLocale: l.title_locale,
        scheduledAt: l.scheduled_at ?? undefined,
      })),
    [lecturesData]
  )

  // 直近の未来の講義を算出
  const nextLectureSlug = useMemo(() => {
    const now = Date.now()
    return lectures
      .filter((l) => l.scheduledAt != null)
      .map((l) => ({ slug: l.slug, time: new Date(l.scheduledAt!).getTime() }))
      .sort((a, b) => a.time - b.time)
      .find((l) => l.time > now)?.slug
  }, [lectures])

  // 教材一覧をマッピング
  const materials: CourseMaterialItem[] = useMemo(
    () =>
      (materialsData ?? []).map((m) => {
        // 一覧は 1 教材につき 1 件で、設定言語に応じて選ばれたドキュメントの値を表示する
        const selected = selectedMaterialDocument(m)
        return {
          id: m.id,
          title: selected.title,
          documentType: m.document_type as 'file' | 'link',
          fileType: m.file_type ?? null,
          thumbnailUrl: m.thumbnail_url ?? null,
          description: fileTypeLabel(m.document_type, m.file_type, t),
          externalUrl: m.external_url ?? null,
          isIndexingSkipped: m.indexing_status === 'skipped',
          displayedRevisedAt: displayedRevisedAt(m),
        }
      }),
    [materialsData, t]
  )

  // コーススコープでフィルタリングしたチャット履歴
  const chats = useMemo(
    () =>
      (threadsData?.threads ?? [])
        .filter(
          (t) =>
            (t as { scope?: { type?: string; course_slug?: string } }).scope?.type === 'course' &&
            (t as { scope?: { type?: string; course_slug?: string } }).scope?.course_slug ===
              courseSlug
        )
        .slice(0, 5)
        .map((t) => ({ id: t.id, title: t.title })),
    [threadsData, courseSlug]
  )

  // 教材からコンテキスト候補を生成（description にコース名を表示）
  const availableContexts = useMemo(
    () =>
      (materialsData ?? []).map((m) => {
        const selected = selectedMaterialDocument(m)
        return {
          id: m.id,
          title: selected.title,
          // 添付した時点のドキュメントを参照へ固定するため、候補にも持たせる
          documentId: selected.id,
          description: m.course_title ?? undefined,
        }
      }),
    [materialsData]
  )

  const handleSubmit = (text: string) => {
    const references: ContextReference[] = attachedContexts.map(toMaterialReference)
    const requestToken = sendMessage(text, {
      scope: { type: 'course', courseSlug, label: course?.title ?? courseSlug },
      references,
    })
    // chat_message_send: コース詳細からの送信は常に新規スレッド
    trackEvent('chat_message_send', {
      screen_name: 'course_detail',
      thread_kind: 'new',
      thread_correlation_id: requestToken,
      scope_type: 'course',
      course_slug: courseSlug,
      attached_material_count: references.length,
      message_length: text.length,
    })
    navigate(`/chat/${requestToken}`)
  }

  const handleLinkMaterialClick = (material: CourseMaterialItem) => {
    trackEvent('material_link_open', {
      screen_name: 'course_detail',
      material_id: material.id,
      material_title: material.title,
      course_slug: courseSlug,
      document_type: 'link',
    })
  }

  const handleMaterialClick = (material: CourseMaterialItem) => {
    navigate(`/courses/${courseSlug}/materials/${material.id}`)
  }

  return (
    <CourseScreen
      title={course?.title ?? ''}
      titleLocale={course?.title_locale}
      closed={isCourseClosed(course?.closes_at, new Date())}
      promptSuggestions={recommendedQuestions}
      lectures={lectures}
      nextLectureSlug={nextLectureSlug}
      materials={materials}
      chats={chats}
      attachedContexts={attachedContexts}
      availableContexts={availableContexts}
      onAttachContext={(item) => setAttachedContexts((prev) => [...prev, item])}
      onDetachContext={(id) => setAttachedContexts((prev) => prev.filter((c) => c.id !== id))}
      onSubmit={handleSubmit}
      onPromptSuggestionClick={handleSubmit}
      onChatClick={(chat) => navigate(`/chat/${chat.id}`)}
      onRenameChat={(chat, title) => renameThread(chat.id, title)}
      onLectureClick={(lecture) => navigate(`/courses/${courseSlug}/lectures/${lecture.slug}`)}
      onMaterialClick={handleMaterialClick}
      onLinkMaterialClick={handleLinkMaterialClick}
      onThumbnailError={refreshMaterialCoversOnError}
      materialCardLayout={isMaterialCardLayoutEnabled()}
    />
  )
}

export default function CoursePage() {
  const t = useTranslation()
  const { courseSlug } = useParams<{ courseSlug: string }>()

  if (!courseSlug) return null

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('common_loading')}
          </div>
        }
      >
        <CourseContent courseSlug={courseSlug} />
      </Suspense>
    </ErrorBoundary>
  )
}
