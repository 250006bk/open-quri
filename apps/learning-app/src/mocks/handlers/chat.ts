import { http, HttpResponse, delay } from 'msw'
import type { ChatStreamEvent } from '@quri/contracts/sse'
import { getMockResponse } from '../data/sample-responses'

interface ChatRequestBody {
  message: string
  thread_id: string | null
  request_token: string
  scope?: { type: string; course_slug?: string; lecture_slug?: string; label?: string } | null
  references?: Array<{
    type: string
    material_id?: string
    probing_result_id?: string
    label?: string
  }>
}

// --- インメモリ state ---

interface StoredMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations: Array<{
    source_type: string
    media_type: string
    title: string
    excerpt: string
    material_id: string
    document_type: 'file' | 'link'
    external_url?: string | null
    page_number?: number
  }>
  sent_at: string
  feedback: 'good' | 'bad' | null
}

interface StoredInstructorQuestion {
  id: string
  status: 'open' | 'closed'
  scope: { type: string; course_slug?: string; lecture_slug?: string }
  question_text: string
  answer_text: string | null
  asked_at: string
  answered_at: string | null
  answer_read_at: string | null
}

interface StoredThread {
  id: string
  title: string
  messages: StoredMessage[]
  created_at: string
  last_message_at: string
  scope: { type: string; course_slug?: string; lecture_slug?: string; label?: string } | null
  instructor_questions: StoredInstructorQuestion[]
}

const threads: Map<string, StoredThread> = new Map()

/** テスト用: インメモリ state をリセット */
export function resetChatState() {
  threads.clear()
}

function generateThreadTitle(content: string): string {
  const maxLen = 30
  if (content.length <= maxLen) return content
  return content.slice(0, maxLen) + '...'
}

/**
 * Vercel AI SDK Data Stream Protocol 準拠のモック SSE レスポンス
 * @see https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol
 * SSOT: packages/contracts/sse/
 */
export const chatHandlers = [
  // スレッド一覧取得
  http.get('/v1/threads', () => {
    const threadList = Array.from(threads.values())
      .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime())
      .map((t) => ({
        id: t.id,
        title: t.title,
        message_count: t.messages.length,
        last_message_at: t.last_message_at,
        created_at: t.created_at,
        scope: t.scope,
      }))

    return HttpResponse.json({ threads: threadList })
  }),

  // スレッド詳細取得
  http.get('/v1/threads/:thread_id', ({ params }) => {
    const thread = threads.get(params.thread_id as string)
    if (!thread) {
      return HttpResponse.json({ detail: 'Thread not found' }, { status: 404 })
    }
    return HttpResponse.json({
      id: thread.id,
      title: thread.title,
      messages: thread.messages,
      scope: thread.scope,
      instructor_questions: thread.instructor_questions,
    })
  }),

  // スレッドスコープ更新
  http.patch('/v1/threads/:thread_id', async ({ params, request }) => {
    const thread = threads.get(params.thread_id as string)
    if (!thread) {
      return HttpResponse.json({ detail: 'Thread not found' }, { status: 404 })
    }
    const body = (await request.json()) as {
      scope?: { type: string; course_slug?: string; lecture_slug?: string; label?: string } | null
    }
    if (body.scope !== undefined) {
      thread.scope = body.scope
    }
    return new HttpResponse(null, { status: 204 })
  }),

  // 講師への質問を作成
  http.post('/v1/threads/:thread_id/instructor-questions', async ({ params, request }) => {
    const thread = threads.get(params.thread_id as string)
    if (!thread) {
      return HttpResponse.json({ detail: 'Thread not found' }, { status: 404 })
    }
    const body = (await request.json()) as { question_text: string }
    if (!body.question_text || body.question_text.trim() === '') {
      return HttpResponse.json({ detail: 'question_text must not be empty' }, { status: 422 })
    }
    if (!thread.scope) {
      return HttpResponse.json({ detail: 'Thread scope is required' }, { status: 409 })
    }
    if (thread.instructor_questions.some((q) => q.status === 'open')) {
      return HttpResponse.json(
        { detail: 'An instructor question is already open' },
        { status: 409 }
      )
    }
    const scope =
      thread.scope.type === 'lecture'
        ? {
            type: 'lecture' as const,
            course_slug: thread.scope.course_slug!,
            lecture_slug: thread.scope.lecture_slug!,
          }
        : { type: 'course' as const, course_slug: thread.scope.course_slug! }
    const question: StoredInstructorQuestion = {
      id: crypto.randomUUID(),
      status: 'open',
      scope,
      question_text: body.question_text,
      answer_text: null,
      asked_at: new Date().toISOString(),
      answered_at: null,
      answer_read_at: null,
    }
    thread.instructor_questions.push(question)
    return HttpResponse.json({ instructor_question: question }, { status: 201 })
  }),

  // 受講生のインボックス: 回答が届いた（closed）自分の質問を横断一覧（新しい順）
  http.get('/v1/users/me/instructor-questions', () => {
    const items = Array.from(threads.values())
      .flatMap((thread) =>
        thread.instructor_questions
          .filter((q) => q.status === 'closed')
          .map((q) => ({
            id: q.id,
            thread_id: thread.id,
            course_slug: q.scope.course_slug ?? '',
            course_title: q.scope.course_slug ?? '',
            lecture_slug: q.scope.lecture_slug ?? null,
            lecture_title: q.scope.lecture_slug ?? null,
            status: q.status,
            question_text: q.question_text,
            answer_text: q.answer_text ?? '',
            asked_at: q.asked_at,
            answered_at: q.answered_at ?? q.asked_at,
            answer_read_at: q.answer_read_at,
          }))
      )
      .sort((a, b) => new Date(b.answered_at).getTime() - new Date(a.answered_at).getTime())
    return HttpResponse.json({ items, next_cursor: null })
  }),

  // 回答の既読化（詳細パネルを開いた時）。回答済みのみ既読化でき、冪等。
  http.post('/v1/users/me/instructor-questions/:instructor_question_id/read', ({ params }) => {
    const located = findInstructorQuestion(params.instructor_question_id as string)
    if (!located) {
      return HttpResponse.json({ detail: 'Instructor question not found' }, { status: 404 })
    }
    if (located.question.status !== 'closed') {
      return HttpResponse.json(
        { detail: 'This instructor question has not been answered yet' },
        { status: 409 }
      )
    }
    if (located.question.answer_read_at === null) {
      located.question.answer_read_at = new Date().toISOString()
    }
    return new HttpResponse(null, { status: 204 })
  }),

  // チャットストリーミング
  http.post('/v1/chat', async ({ request }) => {
    const body = (await request.json()) as ChatRequestBody
    const threadId = body.thread_id ?? crypto.randomUUID()
    const messageId = crypto.randomUUID()
    const textPartId = crypto.randomUUID()
    const now = new Date().toISOString()

    // インメモリ state にスレッド・メッセージを保存
    let thread = threads.get(threadId)
    if (!thread) {
      thread = {
        id: threadId,
        title: generateThreadTitle(body.message),
        messages: [],
        created_at: now,
        last_message_at: now,
        scope: body.scope ?? null,
        instructor_questions: [],
      }
      threads.set(threadId, thread)
    }

    // ユーザーメッセージ保存
    thread.messages.push({
      id: crypto.randomUUID(),
      role: 'user',
      content: body.message,
      citations: [],
      sent_at: now,
      feedback: null,
    })
    thread.last_message_at = now

    // メッセージ内容に基づいてモック回答を取得
    const mockResponse = getMockResponse(body.message)

    // アシスタントメッセージ保存（SSE の messageId と同じ ID を使うことで feedback API と整合）
    thread.messages.push({
      id: messageId,
      role: 'assistant',
      content: mockResponse.response,
      citations: (mockResponse.citations ?? []).map((c) => ({
        source_type: c.sourceType,
        media_type: c.mediaType,
        title: c.title,
        excerpt: c.excerpt,
        material_id: c.materialId,
        document_type: c.documentType,
        ...(c.externalUrl !== undefined && { external_url: c.externalUrl }),
        ...(c.pageNumber != null && { page_number: c.pageNumber }),
      })),
      sent_at: new Date().toISOString(),
      feedback: null,
    })
    thread.last_message_at = new Date().toISOString()

    // SSEストリーミングレスポンスを構築
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: ChatStreamEvent) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        }

        // メッセージ開始
        send({ type: 'start', messageId })

        // カスタムデータ: threadId + requestToken通知
        send({
          type: 'data-thread',
          data: { threadId: threadId, requestToken: body.request_token },
        })

        // ステップ開始
        send({ type: 'start-step' })

        // テキスト部品開始
        send({ type: 'text-start', id: textPartId })

        // ストリーミングレイテンシをシミュレーション
        await delay(100)

        // テキスト差分（適度なチャンクサイズで）
        const text = mockResponse.response
        const chunkSize = 15
        for (let i = 0; i < text.length; i += chunkSize) {
          const chunk = text.slice(i, i + chunkSize)
          send({ type: 'text-delta', id: textPartId, delta: chunk })
          await delay(50)
        }

        // テキスト部品終了
        send({ type: 'text-end', id: textPartId })

        // 引用元ドキュメント
        if (mockResponse.citations) {
          for (const c of mockResponse.citations) {
            send({
              type: 'source-document',
              sourceType: c.sourceType,
              mediaType: c.mediaType,
              title: c.title,
              excerpt: c.excerpt,
              materialId: c.materialId,
              documentType: c.documentType,
              ...(c.pageNumber != null && { pageNumber: c.pageNumber }),
              ...(c.externalUrl != null && { externalUrl: c.externalUrl }),
            })
          }
        }

        // ステップ完了
        send({ type: 'finish-step' })

        // メッセージ完了
        send({ type: 'finish', reason: 'stop' })

        // SSE終了シグナル
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))

        controller.close()
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  }),

  // メッセージフィードバック設定
  http.put('/v1/messages/:message_id/feedback', async ({ params, request }) => {
    const messageId = params.message_id as string
    const located = findMessage(messageId)
    if (!located) {
      return HttpResponse.json({ detail: 'Message not found' }, { status: 404 })
    }
    if (located.message.role !== 'assistant') {
      return HttpResponse.json(
        { detail: 'Feedback can only be set on assistant messages' },
        { status: 400 }
      )
    }
    const body = (await request.json()) as { type?: 'good' | 'bad' }
    if (body.type !== 'good' && body.type !== 'bad') {
      return HttpResponse.json({ detail: 'Invalid feedback type' }, { status: 400 })
    }
    located.message.feedback = body.type
    return new HttpResponse(null, { status: 204 })
  }),

  // メッセージフィードバック解除
  http.delete('/v1/messages/:message_id/feedback', ({ params }) => {
    const messageId = params.message_id as string
    const located = findMessage(messageId)
    if (!located) {
      return HttpResponse.json({ detail: 'Message not found' }, { status: 404 })
    }
    if (located.message.role !== 'assistant') {
      return HttpResponse.json(
        { detail: 'Feedback can only be cleared on assistant messages' },
        { status: 400 }
      )
    }
    located.message.feedback = null
    return new HttpResponse(null, { status: 204 })
  }),
]

function findMessage(messageId: string): { message: StoredMessage } | null {
  for (const thread of threads.values()) {
    const message = thread.messages.find((m) => m.id === messageId)
    if (message) return { message }
  }
  return null
}

function findInstructorQuestion(questionId: string): { question: StoredInstructorQuestion } | null {
  for (const thread of threads.values()) {
    const question = thread.instructor_questions.find((q) => q.id === questionId)
    if (question) return { question }
  }
  return null
}
