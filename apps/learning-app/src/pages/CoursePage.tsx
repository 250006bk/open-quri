import { Suspense, useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import {
  CourseScreen,
  type CourseMaterialItem,
  type CourseLectureItem,
  type ContentPreview,
} from '@/components/screen/course/course-screen'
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
} from '@/features/course'
import { useRecommendedQuestions } from '@/features/recommendations'
import { fileTypeLabel } from '@/lib/file-type-label'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { Loader2 } from 'lucide-react'

function CourseContent({ courseSlug }: { courseSlug: string }) {
  const navigate = useNavigate()
  const $api = useApi()
  const { sendMessage } = useChatStream()
  const [previewContent, setPreviewContent] = useState<ContentPreview | null>(null)
  const [attachedContexts, setAttachedContexts] = useState<PromptInputContextItem[]>([])

  const { questions: recommendedQuestions } = useRecommendedQuestions({ courseSlug })

  const { data: course } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}', {
    params: { path: { course_slug: courseSlug } },
  })
  const { data: materialsData } = $api.useQuery('get', '/v1/courses/{course_slug}/materials', {
    params: { path: { course_slug: courseSlug }, query: { visible: true } },
  })
  const { data: lecturesData } = $api.useQuery('get', '/v1/courses/{course_slug}/lectures', {
    params: { path: { course_slug: courseSlug } },
  })
  const { data: threadsData } = $api.useQuery('get', '/v1/threads')

  // 講義一覧をマッピング
  const lectures: CourseLectureItem[] = useMemo(
    () =>
      (lecturesData ?? []).map((l) => ({
        slug: l.slug,
        title: l.title,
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
      (materialsData ?? []).map((m) => ({
        id: m.id,
        title: m.title,
        documentType: m.document_type as 'file' | 'link',
        description: fileTypeLabel(m.document_type, m.file_type),
        externalUrl: m.external_url ?? null,
        googleDriveFileId: m.google_drive_file_id ?? null,
        isChatReferenceable: m.indexing_status !== 'skipped',
      })),
    [materialsData]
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
      (materialsData ?? []).map((m) => ({
        id: m.id,
        title: m.title,
        description: m.course_title ?? undefined,
      })),
    [materialsData]
  )

  const handleSubmit = (text: string) => {
    const references: ContextReference[] = attachedContexts.map((c) => ({
      type: 'material',
      materialId: c.id,
      label: c.title,
    }))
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

  // プレビュー中の教材を追跡（LinkDocument は anchor として描画されるため file のみ到達する）
  const [previewMaterial, setPreviewMaterial] = useState<CourseMaterialItem | null>(null)
  const handleMaterialClick = (material: CourseMaterialItem) => {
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
        <MaterialPreview materialId={previewMaterial.id} screenName="course_detail" />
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
          preview: previewNode,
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
    <CourseScreen
      title={course?.title ?? ''}
      promptSuggestions={recommendedQuestions}
      lectures={lectures}
      nextLectureSlug={nextLectureSlug}
      materials={materials}
      chats={chats}
      attachedContexts={attachedContexts}
      availableContexts={availableContexts}
      onAttachContext={(item) => setAttachedContexts((prev) => [...prev, item])}
      onDetachContext={(id) => setAttachedContexts((prev) => prev.filter((c) => c.id !== id))}
      previewContent={currentPreviewContent}
      onSubmit={handleSubmit}
      onPromptSuggestionClick={handleSubmit}
      onChatClick={(chat) => navigate(`/chat/${chat.id}`)}
      onLectureClick={(lecture) => navigate(`/courses/${courseSlug}/lectures/${lecture.slug}`)}
      onMaterialClick={handleMaterialClick}
      onLinkMaterialClick={handleLinkMaterialClick}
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

export default function CoursePage() {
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
