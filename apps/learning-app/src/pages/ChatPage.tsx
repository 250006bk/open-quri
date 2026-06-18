import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { useParams, useSearchParams, Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { components } from '@quri/contracts/types'
import type { ChatMessageItem } from '@/components/screen/chat/chat-screen'
import { ChatScreen } from '@/components/screen/chat/chat-screen'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { ContentPreviewDialog } from '@/components/screen/_shared/content-preview-dialog'
import type {
  ChatMessage as StoreChatMessage,
  InstructorQuestionEntry,
  InstructorQuestionDetailItem,
} from '@/features/chat'
import { useChatStream, useChatStore, mapServerTraceSteps } from '@/features/chat'
import { MaterialPreview } from '@/features/course'
import { RecommendedQuestionsCard } from '@/features/recommendations'
import { toContextItem } from '@/features/context'
import type { ScopeRef } from '@/features/context'
import { useApi, useClient } from '@/lib/api-context'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'

type ServerScope =
  | { type: 'course'; course_slug: string }
  | { type: 'lecture'; course_slug: string; lecture_slug: string }

/** サーバーの Scope（snake_case）→ クライアントの ScopeRef（camelCase）に変換 */
function mapServerScope(scope: ServerScope): ScopeRef {
  if (scope.type === 'course') {
    return { type: 'course', courseSlug: scope.course_slug, label: scope.course_slug }
  }
  return {
    type: 'lecture',
    courseSlug: scope.course_slug,
    lectureSlug: scope.lecture_slug,
    label: scope.lecture_slug,
  }
}

type ServerChatMessage = components['schemas']['ChatMessage']
type ServerCitation = components['schemas']['Citation']

/** 表示層は sourceType / mediaType を使わないため、CitationSourceItem の必要フィールドのみに落とす。 */
function storeCitationToItem(
  c: NonNullable<StoreChatMessage['citations']>[number]
): CitationSourceItem {
  return {
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.materialId,
    documentType: c.documentType,
    externalUrl: c.externalUrl,
    pageNumber: c.pageNumber,
  }
}

function serverCitationToItem(c: ServerCitation): CitationSourceItem {
  return {
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.material_id,
    documentType: c.document_type,
    externalUrl: c.external_url,
    pageNumber: c.page_number,
  }
}

/** サーバー Citation → ストア Citation。hydrate 経路で使用。 */
function serverCitationToStore(
  c: ServerCitation
): NonNullable<StoreChatMessage['citations']>[number] {
  return {
    sourceType: c.source_type,
    mediaType: c.media_type,
    title: c.title,
    excerpt: c.excerpt,
    materialId: c.material_id,
    documentType: c.document_type,
    externalUrl: c.external_url,
    pageNumber: c.page_number,
  }
}

/** ストアのメッセージ型 → 画面表示用 ChatMessageItem。feedback は store 側が optional のため null 正規化する。 */
function toChatMessageItemFromStore(m: StoreChatMessage): ChatMessageItem {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    feedback: m.feedback ?? null,
    ...(m.citations &&
      m.citations.length > 0 && { citations: m.citations.map(storeCitationToItem) }),
    ...(m.traceSteps?.length && { traceSteps: m.traceSteps }),
  }
}

/** サーバー型 → 画面表示用 ChatMessageItem。サーバー側は feedback が required のため正規化不要。 */
function toChatMessageItemFromServer(m: ServerChatMessage): ChatMessageItem {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    feedback: m.feedback,
    ...(m.citations.length > 0 && { citations: m.citations.map(serverCitationToItem) }),
    ...(m.trace_steps?.length && { traceSteps: mapServerTraceSteps(m.trace_steps) }),
  }
}

type ServerInstructorQuestion = components['schemas']['InstructorQuestionThreadItem']

/** サーバーの講師への質問 → ストア型。時刻は ms に正規化する。 */
function mapServerInstructorQuestion(q: ServerInstructorQuestion): InstructorQuestionEntry {
  return {
    id: q.id,
    status: q.status,
    questionText: q.question_text,
    answerText: q.answer_text,
    askedAt: new Date(q.asked_at).getTime(),
    answeredAt: q.answered_at ? new Date(q.answered_at).getTime() : null,
    answerReadAt: q.answer_read_at ? new Date(q.answer_read_at).getTime() : null,
  }
}

export default function ChatPage() {
  const { threadId } = useParams<{ threadId: string }>()
  const [inputValue, setInputValue] = useState('')
  const [isScopePending, setIsScopePending] = useState(false)
  const [previewSource, setPreviewSource] = useState<CitationSourceItem | null>(null)
  const [pendingFeedbackMessageIds, setPendingFeedbackMessageIds] = useState<Set<string>>(
    () => new Set()
  )
  // SSE エラー（thread.error）と分離して管理し、意味を混ぜない
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  // 講師への質問: Popover を開いている assistant メッセージと送信状態
  const [openInstructorQuestionMessageId, setOpenInstructorQuestionMessageId] = useState<
    string | null
  >(null)
  const [isSubmittingInstructorQuestion, setIsSubmittingInstructorQuestion] = useState(false)
  const [instructorQuestionSubmitted, setInstructorQuestionSubmitted] = useState(false)
  const [instructorQuestionError, setInstructorQuestionError] = useState<string | null>(null)
  // 詳細パネルで開いている講師への質問は URL（?instructorQuestion=<id>）を single source of
  // truth とする。ステータス行クリックもサイドバー遷移も URL を更新して開く。
  const [searchParams, setSearchParams] = useSearchParams()
  const $api = useApi()
  const client = useClient()
  const queryClient = useQueryClient()

  // --- データ取得 ---

  // ストアからスレッド状態を取得（ストリーミング中やhydrate済みのスレッド）
  const thread = useChatStore((s) => (threadId ? s.threads.get(threadId) : undefined))

  // サーバーからスレッド詳細を取得（ストアに未登録の場合のみ有効化）
  const { data: serverThread } = $api.useQuery(
    'get',
    '/v1/threads/{thread_id}',
    { params: { path: { thread_id: threadId! } } },
    { enabled: !!threadId && !thread }
  )

  // requestToken → realThreadId のリダイレクトマップ
  const redirectTo = useChatStore((s) => (threadId ? s.pendingRedirects.get(threadId) : undefined))

  // ストリーミング状態（threadId で追跡）
  const { sendMessage, isLoading, error } = useChatStream(threadId)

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

  // 講師への質問: ストア優先、なければサーバーデータから
  const instructorQuestions = useMemo<InstructorQuestionEntry[]>(() => {
    if (thread?.instructorQuestions) return thread.instructorQuestions
    if (serverThread?.instructor_questions?.length) {
      return serverThread.instructor_questions.map(mapServerInstructorQuestion)
    }
    return []
  }, [thread?.instructorQuestions, serverThread?.instructor_questions])

  const messages = useMemo<ChatMessageItem[]>(() => {
    const base: { ts: number; item: ChatMessageItem }[] = thread?.messages?.length
      ? thread.messages.map((m) => ({ ts: m.timestamp, item: toChatMessageItemFromStore(m) }))
      : serverThread?.messages?.length
        ? serverThread.messages.map((m) => ({
            ts: new Date(m.sent_at).getTime(),
            item: toChatMessageItemFromServer(m),
          }))
        : []
    if (instructorQuestions.length === 0) return base.map((b) => b.item)
    // 講師への質問は AI 対話に混ぜず、ステータス行だけを時系列位置に差し込む。
    // 送信（asked_at）の「送りました」に加え、回答済み（answered_at）があれば
    // その時刻に「届きました」も出す（復元したクローズ済み質問を正しく表す）。
    const markers: { ts: number; item: ChatMessageItem }[] = instructorQuestions.flatMap((q) => {
      const items: { ts: number; item: ChatMessageItem }[] = [
        {
          ts: q.askedAt,
          item: {
            id: `instructor-question-sent-${q.id}`,
            role: 'instructor_question_status',
            content: '',
            instructorQuestionStatus: 'sent',
            instructorQuestionId: q.id,
          },
        },
      ]
      if (q.answeredAt != null) {
        items.push({
          ts: q.answeredAt,
          item: {
            id: `instructor-question-answered-${q.id}`,
            role: 'instructor_question_status',
            content: '',
            instructorQuestionStatus: 'answered',
            instructorQuestionId: q.id,
          },
        })
      }
      return items
    })
    return [...base, ...markers].sort((a, b) => a.ts - b.ts).map((x) => x.item)
  }, [thread?.messages, serverThread?.messages, instructorQuestions])

  // スコープのコースが講師への質問を許可しているか。新規コースの既定は false（opt-in）で、
  // サーバも無効コースは 403 で弾く。取得前（undefined）は「未確認」として送信させない
  // （コース詳細を取得する前に開いて送れてしまう穴を塞ぐ）。
  const { data: scopeCourseDetail } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}',
    { params: { path: { course_slug: activeScopeCourseSlug! } } },
    { enabled: !!activeScopeCourseSlug }
  )
  const courseAllowsInstructorQuestion = scopeCourseDetail?.instructor_question_enabled === true

  // 送信可否: スコープ有 かつ コースが許可と確認済み かつ オープンな講師への質問が無いとき
  const hasOpenInstructorQuestion = useMemo(
    () => instructorQuestions.some((q) => q.status === 'open'),
    [instructorQuestions]
  )
  const canAskInstructor =
    effectiveScope !== null && courseAllowsInstructorQuestion && !hasOpenInstructorQuestion
  const instructorQuestionDisabledReason = !effectiveScope
    ? t('chat_ask_instructor_scope_required')
    : hasOpenInstructorQuestion
      ? t('chat_ask_instructor_pending_reason')
      : undefined
  // ボタン表示: スコープ未設定（scope 選択を促す無効ボタン）か、コース許可を確認できたときだけ。
  // スコープ有 ×（コース詳細の取得前 or 無効）では出さない。
  const showInstructorQuestion = effectiveScope === null || courseAllowsInstructorQuestion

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

  // 詳細パネルで開く質問 ID は URL（?instructorQuestion=<id>）が single source of truth。
  // ステータス行クリックもサイドバー遷移も URL を更新するため、選択は常に一意に定まる。
  const detailQuestionId = searchParams.get('instructorQuestion')

  // 開いている質問エントリを先に派生させ、表示 DTO と既読化 effect の入力を一本化する。
  const detailQuestion = useMemo<InstructorQuestionEntry | null>(
    () =>
      detailQuestionId
        ? (instructorQuestions.find((q) => q.id === detailQuestionId) ?? null)
        : null,
    [detailQuestionId, instructorQuestions]
  )

  // 詳細パネルに渡す表示用 DTO（store 状態 'closed' は表示語 'answered' に対応づける）
  const instructorQuestionDetailItem = useMemo<InstructorQuestionDetailItem | null>(() => {
    if (!detailQuestion) return null
    return {
      id: detailQuestion.id,
      status: detailQuestion.status === 'closed' ? 'answered' : 'open',
      scopeLabel,
      question: detailQuestion.questionText,
      ...(detailQuestion.answerText != null && { answer: detailQuestion.answerText }),
    }
  }, [detailQuestion, scopeLabel])

  // 既読化 POST 済み/送信中の質問 ID。store の hydrate 状態に依存せず重複 POST を防ぐ。
  const readPostedRef = useRef<Set<string>>(new Set())

  // 既読化: 回答済み（closed）かつ未読の質問の詳細パネルを開いた時に一度だけサーバへ同期する
  // （外部同期のみで store は書き換えない）。スレッドを開いただけ（パネル未オープン）では
  // 発火しない。成功したらサイドバーのインボックス（未読ドット）を最新化する。
  useEffect(() => {
    if (!detailQuestion || detailQuestion.status !== 'closed') return
    if (detailQuestion.answerReadAt !== null) return
    const questionId = detailQuestion.id
    if (readPostedRef.current.has(questionId)) return
    readPostedRef.current.add(questionId)
    let cancelled = false
    client
      .POST('/v1/users/me/instructor-questions/{instructor_question_id}/read', {
        params: { path: { instructor_question_id: questionId } },
      })
      .then(({ error: readError }) => {
        if (cancelled) return
        if (readError) {
          console.error('講師質問の既読化に失敗しました', readError)
          readPostedRef.current.delete(questionId) // 失敗時は再試行できるよう解除
          return
        }
        queryClient.invalidateQueries({
          queryKey: ['get', '/v1/users/me/instructor-questions'],
        })
      })
      .catch((err) => {
        console.error('講師質問の既読化に失敗しました', err)
        if (!cancelled) readPostedRef.current.delete(questionId)
      })
    return () => {
      cancelled = true
    }
  }, [detailQuestion, client, queryClient])

  // スレッド切替時は feedback 関連のローカル state をリセット
  // （ChatPage はルート間で再利用されるため、別スレッドに残留させない）
  useEffect(() => {
    setFeedbackError(null)
    setPendingFeedbackMessageIds(new Set())
    setOpenInstructorQuestionMessageId(null)
    setIsSubmittingInstructorQuestion(false)
    setInstructorQuestionSubmitted(false)
    setInstructorQuestionError(null)
    // 詳細パネルの選択は URL に持つため、ここでのリセットは不要
    // （スレッド遷移時は URL ごと切り替わる）
  }, [threadId])

  // --- Hook 集約ここまで ---

  // confirmThread 後のリダイレクト（宣言的ナビゲーション）
  if (redirectTo) {
    return <Navigate to={`/chat/${redirectTo}`} replace />
  }

  // --- ストアへの遅延hydrate（変更操作の直前に実行） ---

  /** サーバーデータからストアにスレッドを投入する（未投入時のみ） */
  const ensureStoreThread = () => {
    if (!threadId || useChatStore.getState().threads.has(threadId)) return
    if (!serverThread) return
    const mappedMessages = serverThread.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: new Date(m.sent_at).getTime(),
      feedback: m.feedback,
      ...(m.citations.length > 0 && { citations: m.citations.map(serverCitationToStore) }),
      ...(m.trace_steps?.length && {
        traceSteps: mapServerTraceSteps(m.trace_steps),
      }),
    }))
    const scope = serverThread.scope ? mapServerScope(serverThread.scope) : null
    const serverInstructorQuestions = (serverThread.instructor_questions ?? []).map(
      mapServerInstructorQuestion
    )
    useChatStore
      .getState()
      .hydrateThread(threadId, mappedMessages, scope, serverInstructorQuestions)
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

  /**
   * メッセージのフィードバックを更新する（楽観的更新＋エラー時ロールバック）。
   * pendingFeedbackMessageIds で同一メッセージ連打を抑止しているため、
   * ロールバック時に後発処理と競合しない。
   */
  const handleFeedback = async (messageId: string, next: 'good' | 'bad' | null) => {
    if (!threadId) return
    if (pendingFeedbackMessageIds.has(messageId)) return

    ensureStoreThread()
    const entry = useChatStore.getState().threads.get(threadId)
    const previous = entry?.messages.find((m) => m.id === messageId)?.feedback ?? null

    useChatStore.getState().setMessageFeedback(threadId, messageId, next)
    setFeedbackError(null)
    setPendingFeedbackMessageIds((current) => {
      const updated = new Set(current)
      updated.add(messageId)
      return updated
    })

    try {
      if (next === null) {
        const { error: deleteError } = await client.DELETE('/v1/messages/{message_id}/feedback', {
          params: { path: { message_id: messageId } },
        })
        if (deleteError) throw new Error('DELETE feedback failed')
      } else {
        const { error: putError } = await client.PUT('/v1/messages/{message_id}/feedback', {
          params: { path: { message_id: messageId } },
          body: { type: next },
        })
        if (putError) throw new Error('PUT feedback failed')
      }
    } catch (err) {
      console.error('フィードバックの保存に失敗しました', err)
      useChatStore.getState().setMessageFeedback(threadId, messageId, previous)
      setFeedbackError(t('chat_feedback_save_error'))
    } finally {
      setPendingFeedbackMessageIds((current) => {
        const updated = new Set(current)
        updated.delete(messageId)
        return updated
      })
    }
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

  // 講師への質問の Popover 開閉。開き直したら前回の送信済み表示・エラーをリセットする。
  const handleInstructorQuestionOpenChange = (messageId: string, open: boolean) => {
    setOpenInstructorQuestionMessageId(open ? messageId : null)
    if (open) {
      setInstructorQuestionSubmitted(false)
      setInstructorQuestionError(null)
    }
  }

  // 講師への質問を送信する（成功でストアに追加し、確認ビューに切り替える）。
  const handleInstructorQuestionSubmit = async (messageId: string, questionText: string) => {
    if (!threadId) return
    setOpenInstructorQuestionMessageId(messageId)
    setIsSubmittingInstructorQuestion(true)
    setInstructorQuestionError(null)
    try {
      const { data, error: postError } = await client.POST(
        '/v1/threads/{thread_id}/instructor-questions',
        { params: { path: { thread_id: threadId } }, body: { question_text: questionText } }
      )
      setIsSubmittingInstructorQuestion(false)
      if (postError || !data) {
        setInstructorQuestionError(t('chat_ask_instructor_submit_error'))
        return
      }
      // 送信後も同スレッドで AI 対話を継続できるよう、チャット系の状態には触れない。
      ensureStoreThread()
      useChatStore
        .getState()
        .addInstructorQuestion(threadId, mapServerInstructorQuestion(data.instructor_question))
      setInstructorQuestionSubmitted(true)
    } catch {
      setIsSubmittingInstructorQuestion(false)
      setInstructorQuestionError(t('chat_ask_instructor_submit_error'))
    }
  }

  // ステータス行クリックで詳細パネルを開く。URL を SoT とし ?instructorQuestion=<id> を
  // 更新する（既読化は detailQuestionId を見る effect 側で実行）。サイドバーから別の質問を
  // 開いた時も URL が変わるため、選択が古い state に引きずられない。
  const handleOpenInstructorQuestionDetail = (questionId: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('instructorQuestion', questionId)
    setSearchParams(next, { replace: true })
  }

  // 詳細パネルを閉じる。URL の選択パラメータを除去する。
  const handleInstructorQuestionDetailOpenChange = (open: boolean) => {
    if (open) return
    if (searchParams.has('instructorQuestion')) {
      const next = new URLSearchParams(searchParams)
      next.delete('instructorQuestion')
      setSearchParams(next, { replace: true })
    }
  }

  return (
    <>
      <ChatScreen
        messages={messages}
        onCitationClick={setPreviewSource}
        isLoading={isLoading}
        error={[error, feedbackError].filter(Boolean).join(' / ') || null}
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
        instructorQuestion={
          showInstructorQuestion
            ? {
                canAskInstructor,
                disabledReason: instructorQuestionDisabledReason,
                scopeLabel,
                openForMessageId: openInstructorQuestionMessageId,
                onOpenChange: handleInstructorQuestionOpenChange,
                onSubmit: handleInstructorQuestionSubmit,
                isSubmitting: isSubmittingInstructorQuestion,
                submitted: instructorQuestionSubmitted,
                validationError: instructorQuestionError,
              }
            : undefined
        }
        instructorQuestionDetail={{
          open: instructorQuestionDetailItem !== null,
          onOpenChange: handleInstructorQuestionDetailOpenChange,
          detail: instructorQuestionDetailItem,
          onOpen: handleOpenInstructorQuestionDetail,
        }}
        streamingStatus={
          thread?.streamingPhase != null || (thread?.toolSteps?.length ?? 0) > 0
            ? { phase: thread!.streamingPhase, toolSteps: thread!.toolSteps }
            : null
        }
        inputPrefix={
          <RecommendedQuestionsCard
            onSelectQuestion={setInputValue}
            courseSlug={activeScopeCourseSlug}
            lectureSlug={activeScopeLectureSlug}
          />
        }
      />

      <ContentPreviewDialog
        open={previewSource !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewSource(null)
        }}
        title={previewSource?.title ?? ''}
        preview={
          previewSource && (
            <ErrorBoundary
              resetKeys={[previewSource.materialId]}
              fallback={
                <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                  {t('material_preview_load_error')}
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                    {t('common_loading')}
                  </div>
                }
              >
                <MaterialPreview
                  materialId={previewSource.materialId}
                  initialPage={previewSource.pageNumber}
                />
              </Suspense>
            </ErrorBoundary>
          )
        }
        actions={
          previewSource?.excerpt && (
            <blockquote className="max-h-32 w-full overflow-y-auto border-l-2 border-muted-foreground/30 pl-3 text-sm text-foreground">
              {previewSource.excerpt}
            </blockquote>
          )
        }
      />
    </>
  )
}
