import { useCallback, useMemo, useState } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { ChatScreen } from '@/components/screen/chat/chat-screen'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { CitationPreviewDialog } from '@/components/screen/_shared/citation-preview-dialog'
import type { ChatMessageItem } from '@/features/chat'
import {
  hydrateThreadFromServer,
  useChatStream,
  useChatStore,
  mapServerScope,
  mergeInstructorQuestionMarkers,
  toChatMessageItemFromServer,
  toChatMessageItemFromStore,
  toOperationError,
  toStreamingStatus,
  useInstructorQuestionFlow,
  useMessageFeedback,
} from '@/features/chat'
import { RecommendedQuestionsCard } from '@/features/recommendations'
import { toContextItem } from '@/features/context'
import type { ScopeRef } from '@/features/context'
import { useApi, useClient } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'

export default function ChatPage() {
  const { threadId } = useParams<{ threadId: string }>()
  const [inputValue, setInputValue] = useState('')
  const [isScopePending, setIsScopePending] = useState(false)
  const [previewSource, setPreviewSource] = useState<CitationSourceItem | null>(null)
  const $api = useApi()
  const client = useClient()

  // --- データ取得 ---

  // ストアからスレッド状態を取得（ストリーミング中やhydrate済みのスレッド）
  const thread = useChatStore((s) => (threadId ? s.threads.get(threadId) : undefined))

  // requestToken → realThreadId のリダイレクトマップ
  const redirectTo = useChatStore((s) => (threadId ? s.pendingRedirects.get(threadId) : undefined))

  // 画面外で更新される講師の回答を反映するため、スレッド詳細も取得する。
  const { data: serverThread } = $api.useQuery(
    'get',
    '/v1/threads/{thread_id}',
    { params: { path: { thread_id: threadId! } } },
    { enabled: !!threadId && !redirectTo, staleTime: 30_000 }
  )

  // ストリーミング状態（threadId で追跡）
  const { sendMessage, isLoading, error } = useChatStream(threadId)

  const ensureStoreThread = useCallback(() => {
    if (threadId && serverThread) hydrateThreadFromServer(threadId, serverThread)
  }, [threadId, serverThread])

  const { handleFeedback, pendingFeedbackMessageIds, feedbackError, dismissFeedbackError } =
    useMessageFeedback({ threadId, ensureStoreThread })

  // --- 表示データの派生（ストア優先、なければサーバーデータから） ---

  // スコープ: ストア → サーバー → null
  const effectiveScope = useMemo(
    () => thread?.scope ?? (serverThread?.scope ? mapServerScope(serverThread.scope) : null),
    [thread?.scope, serverThread?.scope]
  )

  const activeScopeCourseSlug =
    effectiveScope?.type === 'course' || effectiveScope?.type === 'lecture'
      ? effectiveScope.courseSlug
      : undefined
  const activeScopeLectureSlug =
    effectiveScope?.type === 'lecture' ? effectiveScope.lectureSlug : undefined

  // スコープポップオーバー用コース一覧
  const { data: coursesData } = $api.useQuery('get', '/v1/users/me/courses')

  const scopeLabel = useMemo(() => {
    if (!effectiveScope) return t('chat_scope_all_courses_label')
    const isFallbackLabel =
      effectiveScope.label === effectiveScope.courseSlug ||
      (effectiveScope.type === 'lecture' && effectiveScope.label === effectiveScope.lectureSlug)
    if (!isFallbackLabel) return effectiveScope.label
    const course = coursesData?.find((c) => c.slug === effectiveScope.courseSlug)
    if (effectiveScope.type === 'course') return course?.title ?? effectiveScope.courseSlug
    const lecture = course?.lectures.find((l) => l.slug === effectiveScope.lectureSlug)
    return lecture?.title ?? effectiveScope.lectureSlug
  }, [effectiveScope, coursesData])

  const scopeCourses = useMemo(() => {
    return (coursesData ?? []).map((c) => ({
      slug: c.slug,
      title: c.title,
      lectures: c.lectures.map((l) => ({ slug: l.slug, title: l.title })),
    }))
  }, [coursesData])

  const attachedContexts = useMemo(
    () => (thread?.references ?? []).map(toContextItem),
    [thread?.references]
  )

  // スコープに応じた教材をコンテキスト候補として取得
  const { data: scopeMaterials } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials',
    {
      params: {
        path: {
          course_slug: activeScopeCourseSlug!,
          lecture_slug: activeScopeLectureSlug!,
        },
        query: { visible: true },
      },
    },
    { enabled: !!activeScopeCourseSlug && !!activeScopeLectureSlug }
  )
  const { data: courseScopeMaterials } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/materials',
    { params: { path: { course_slug: activeScopeCourseSlug! }, query: { visible: true } } },
    { enabled: !!activeScopeCourseSlug && !activeScopeLectureSlug }
  )

  const availableContexts = useMemo(() => {
    const rawMaterials = scopeMaterials ?? courseScopeMaterials ?? []
    return rawMaterials.map((m) => {
      const parts = [m.course_title, m.lecture_title].filter(Boolean)
      return {
        id: m.id,
        title: m.title,
        description: parts.length > 0 ? parts.join('/') : undefined,
      }
    })
  }, [scopeMaterials, courseScopeMaterials])

  const {
    instructorQuestions,
    instructorQuestion,
    instructorQuestionDetail,
    errorDialogMessage,
    dismissErrorDialog,
  } = useInstructorQuestionFlow({
    threadId,
    scope: effectiveScope,
    scopeLabel,
    serverInstructorQuestions: serverThread?.instructor_questions,
    ensureStoreThread,
  })

  const messages = useMemo<ChatMessageItem[]>(() => {
    const base: { ts: number; item: ChatMessageItem }[] = thread?.messages?.length
      ? thread.messages.map((m) => ({ ts: m.timestamp, item: toChatMessageItemFromStore(m) }))
      : serverThread?.messages?.length
        ? serverThread.messages.map((m) => ({
            ts: new Date(m.sent_at).getTime(),
            item: toChatMessageItemFromServer(m),
          }))
        : []
    return mergeInstructorQuestionMarkers(base, instructorQuestions)
  }, [thread?.messages, serverThread?.messages, instructorQuestions])

  // --- Hook 集約ここまで ---

  // confirmThread 後のリダイレクト（宣言的ナビゲーション）
  if (redirectTo) {
    return <Navigate to={`/chat/${redirectTo}`} replace />
  }

  // --- イベントハンドラ ---

  const handleAttachContext = (item: { id: string; title: string }) => {
    if (threadId) {
      ensureStoreThread()
      useChatStore.getState().addReference(threadId, {
        type: 'material',
        materialId: item.id,
        label: item.title,
      })
    }
  }

  const handleDetachContext = (id: string) => {
    if (threadId) {
      ensureStoreThread()
      useChatStore.getState().removeReference(threadId, id)
    }
  }

  const handleSubmit = (text: string) => {
    if (isScopePending) return
    ensureStoreThread()
    const references = thread?.references ?? []
    sendMessage(text, { threadId, references })
    // chat_message_send: 既存スレッドへの送信（threadId が確定している）。
    // course_slug / lecture_slug はスコープから取得できる場合のみ送る。
    const scopeType = effectiveScope?.type ?? 'none'
    trackEvent('chat_message_send', {
      screen_name: 'chat_thread',
      thread_kind: 'existing',
      thread_id: threadId!,
      scope_type: scopeType,
      ...(activeScopeCourseSlug ? { course_slug: activeScopeCourseSlug } : {}),
      ...(activeScopeLectureSlug ? { lecture_slug: activeScopeLectureSlug } : {}),
      attached_material_count: references.length,
      message_length: text.length,
    })
    setInputValue('')
  }

  /** スコープをローカルストアとサーバーの両方に反映する（PATCH完了まで送信をブロック） */
  const persistScope = async (scope: ScopeRef | null) => {
    if (!threadId) return
    ensureStoreThread()
    const previousScope = useChatStore.getState().threads.get(threadId)?.scope ?? null
    useChatStore.getState().setScope(threadId, scope)
    // サーバーにもスコープ変更を永続化（完了まで isScopePending で送信をブロック）
    const serverScope = scope
      ? scope.type === 'course'
        ? { type: 'course' as const, course_slug: scope.courseSlug }
        : {
            type: 'lecture' as const,
            course_slug: scope.courseSlug,
            lecture_slug: scope.lectureSlug,
          }
      : null
    setIsScopePending(true)
    try {
      const { error: patchError } = await client.PATCH('/v1/threads/{thread_id}', {
        params: { path: { thread_id: threadId } },
        body: { scope: serverScope ?? undefined },
      })
      if (patchError) {
        console.error('スコープの保存に失敗しました', patchError)
        useChatStore.getState().setScope(threadId, previousScope)
      }
    } catch (err) {
      console.error('スコープの保存に失敗しました', err)
      useChatStore.getState().setScope(threadId, previousScope)
    } finally {
      setIsScopePending(false)
    }
  }

  const handleScopeAllCourses = async () => {
    await persistScope(null)
  }

  const handleScopeCourse = async (slug: string) => {
    const course = coursesData?.find((c) => c.slug === slug)
    await persistScope({
      type: 'course',
      courseSlug: slug,
      label: course?.title ?? slug,
    })
  }

  const handleScopeLecture = async (courseSlug: string, lectureSlug: string) => {
    const course = coursesData?.find((c) => c.slug === courseSlug)
    const lecture = course?.lectures.find((l) => l.slug === lectureSlug)
    await persistScope({
      type: 'lecture',
      courseSlug,
      lectureSlug,
      label: lecture?.title ?? lectureSlug,
    })
  }

  return (
    <>
      <ChatScreen
        messages={messages}
        onCitationClick={setPreviewSource}
        isLoading={isLoading}
        error={error}
        operationError={toOperationError(
          { message: errorDialogMessage, onDismiss: dismissErrorDialog },
          { message: feedbackError, onDismiss: dismissFeedbackError }
        )}
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSubmit={handleSubmit}
        scopeLabel={scopeLabel}
        courses={scopeCourses}
        activeCourseSlug={activeScopeCourseSlug}
        activeLectureSlug={activeScopeLectureSlug}
        onAllCoursesClick={handleScopeAllCourses}
        onCourseClick={handleScopeCourse}
        onLectureClick={handleScopeLecture}
        attachedContexts={attachedContexts}
        availableContexts={availableContexts}
        onAttachContext={handleAttachContext}
        onDetachContext={handleDetachContext}
        onFeedback={handleFeedback}
        pendingFeedbackMessageIds={pendingFeedbackMessageIds}
        instructorQuestion={instructorQuestion}
        instructorQuestionDetail={instructorQuestionDetail}
        streamingStatus={toStreamingStatus(thread)}
        inputPrefix={
          <RecommendedQuestionsCard
            onSelectQuestion={setInputValue}
            courseSlug={activeScopeCourseSlug}
            lectureSlug={activeScopeLectureSlug}
          />
        }
      />

      <CitationPreviewDialog source={previewSource} onClose={() => setPreviewSource(null)} />
    </>
  )
}
