import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ChatPage from './ChatPage'
import { TestApiProvider } from '@/test/api-test-utils'
import { useChatStore } from '@/features/chat'

const mockTrackEvent = vi.fn()
vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

const mockApiGet = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

// MaterialPreview をモック（pdfjs の DOMMatrix 依存を回避）
vi.mock('@/features/course', () => ({
  MaterialPreview: () => <div data-testid="material-preview" />,
}))

// ChatScreen をモック — props を検証可能に
let lastChatScreenProps: Record<string, unknown> = {}
vi.mock('@/components/screen/chat/chat-screen', () => ({
  ChatScreen: (props: Record<string, unknown>) => {
    lastChatScreenProps = props
    const messages = props.messages as Array<{ id: string; role: string; content: string }>
    return (
      <div data-testid="chat-screen">
        {(messages ?? []).map((m) => (
          <div key={m.id} data-testid={`msg-${m.role}`}>
            {m.content}
          </div>
        ))}
        {props.scopeLabel && <div data-testid="scope-label">{String(props.scopeLabel)}</div>}
      </div>
    )
  },
}))

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

function renderChatPage(threadId: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/chat/${threadId}`]}>
          <Routes>
            <Route path="/chat/:threadId" element={<ChatPage />} />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('ChatPage', () => {
  beforeEach(() => {
    useChatStore.setState({
      threads: new Map(),
    })
    lastChatScreenProps = {}
    vi.clearAllMocks()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/courses') {
        return Promise.resolve(
          mockResponse([
            {
              slug: 'llm-2026s',
              title: 'LLM講座',
              lectures: [{ slug: 'lec-01', title: '第1回' }],
            },
          ])
        )
      }
      if (url === '/v1/courses/{course_slug}') {
        return Promise.resolve(
          mockResponse({
            slug: 'llm-2026s',
            title: 'LLM講座',
            start_date: null,
            instructor_question_enabled: true,
          })
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('既存スレッドをhydrateしてメッセージを表示する', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/threads/{thread_id}') {
        return Promise.resolve(
          mockResponse({
            id: 'thread-1',
            title: 'テスト',
            messages: [
              {
                id: 'msg-1',
                role: 'user',
                content: 'テスト質問',
                citations: [],
                references: [],
                sent_at: '2026-01-01T00:00:00Z',
              },
              {
                id: 'msg-2',
                role: 'assistant',
                content: '回答です',
                citations: [],
                references: [],
                sent_at: '2026-01-01T00:00:01Z',
              },
            ],
          })
        )
      }
      if (url === '/v1/users/me/courses') {
        return Promise.resolve(
          mockResponse([
            {
              slug: 'llm-2026s',
              title: 'LLM講座',
              lectures: [{ slug: 'lec-01', title: '第1回' }],
            },
          ])
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderChatPage('thread-1')

    await waitFor(() => {
      expect(screen.getByText('テスト質問')).toBeInTheDocument()
    })
    expect(screen.getByText('回答です')).toBeInTheDocument()
  })

  it('ストアに既にあるスレッドはfetchせずに表示する', async () => {
    useChatStore
      .getState()
      .setMessages('thread-cached', [
        { id: 'msg-1', role: 'user', content: 'キャッシュ済み', timestamp: 1000 },
      ])

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    renderChatPage('thread-cached')

    await waitFor(() => {
      expect(screen.getByText('キャッシュ済み')).toBeInTheDocument()
    })

    const threadDetailCalls = fetchSpy.mock.calls.filter((call) => {
      const url = (call[0] as Request).url
      return url.includes('/v1/threads/thread-cached')
    })
    expect(threadDetailCalls).toHaveLength(0)
  })

  it('スコープラベルが表示される', async () => {
    useChatStore
      .getState()
      .setMessages('thread-scoped', [
        { id: 'msg-1', role: 'user', content: 'スコープ付き', timestamp: 1000 },
      ])
    useChatStore.getState().setScope('thread-scoped', {
      type: 'course',
      courseSlug: 'llm-2026s',
      label: 'LLM講座',
    })

    renderChatPage('thread-scoped')

    await waitFor(() => {
      expect(screen.getByTestId('scope-label')).toHaveTextContent('LLM講座')
    })
  })

  it('referencesがattachedContextsとしてChatScreenに渡される', async () => {
    useChatStore
      .getState()
      .setMessages('thread-refs', [
        { id: 'msg-1', role: 'user', content: 'hello', timestamp: 1000 },
      ])
    useChatStore.getState().addReference('thread-refs', {
      type: 'material',
      materialId: 'mat-1',
      label: 'スライド',
    })

    renderChatPage('thread-refs')

    await waitFor(() => {
      expect(screen.getByText('hello')).toBeInTheDocument()
    })

    const attached = lastChatScreenProps.attachedContexts as Array<{ id: string; title: string }>
    expect(attached).toHaveLength(1)
    expect(attached[0]).toEqual({ id: 'mat-1', title: 'スライド' })
  })

  it('スコープなしの場合「すべてのコース」が表示される', async () => {
    useChatStore
      .getState()
      .setMessages('thread-noscope', [
        { id: 'msg-1', role: 'user', content: 'no scope', timestamp: 1000 },
      ])

    renderChatPage('thread-noscope')

    await waitFor(() => {
      expect(screen.getByTestId('scope-label')).toHaveTextContent('すべてのコース')
    })
  })

  it('スコープ更新中は送信がブロックされる', async () => {
    // PATCH を遅延させる Promise を用意
    let resolvePatch!: () => void
    const patchPromise = new Promise<void>((resolve) => {
      resolvePatch = resolve
    })

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/threads/thread-block') && !url.includes('?')) {
        await patchPromise
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore
      .getState()
      .setMessages('thread-block', [
        { id: 'msg-1', role: 'user', content: 'test', timestamp: 1000 },
      ])

    renderChatPage('thread-block')

    await waitFor(() => {
      expect(screen.getByText('test')).toBeInTheDocument()
    })

    // スコープ変更を開始（PATCHは未完了）
    const onCourseClick = lastChatScreenProps.onCourseClick as (slug: string) => void
    await act(async () => {
      onCourseClick('llm-2026s')
    })
    // isScopePending が true になるまで待つ
    await waitFor(() => {
      // re-render 後の props を取得するため snapshot を待つ
    })

    // PATCH進行中 → onSubmit を呼んでもガードされることを確認
    const onSubmit = lastChatScreenProps.onSubmit as (text: string) => void
    act(() => {
      onSubmit('送信テスト')
    })

    // PATCH中なので送信されず、fetch に POST /v1/chat が呼ばれていないことを確認
    const chatPostCalls = fetchSpy.mock.calls.filter((call) => {
      const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
      return url.includes('/v1/chat')
    })
    expect(chatPostCalls).toHaveLength(0)

    // PATCHを完了させる
    resolvePatch()
    await waitFor(() => {
      expect(lastChatScreenProps.isLoading).toBe(false)
    })

    fetchSpy.mockRestore()
  })

  it('PATCH失敗時にスコープが元に戻る', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/threads/') && !url.includes('/v1/threads?')) {
        // PATCH: 失敗させる
        return new Response('Internal Server Error', { status: 500 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore
      .getState()
      .setMessages('thread-rollback', [
        { id: 'msg-1', role: 'user', content: 'test', timestamp: 1000 },
      ])
    useChatStore.getState().setScope('thread-rollback', {
      type: 'course',
      courseSlug: 'original-course',
      label: '元のコース',
    })

    renderChatPage('thread-rollback')

    await waitFor(() => {
      expect(screen.getByTestId('scope-label')).toHaveTextContent('元のコース')
    })

    // スコープ変更を試みる（PATCH は失敗する）
    const onCourseClick = lastChatScreenProps.onCourseClick as (slug: string) => void
    onCourseClick('llm-2026s')

    // PATCH 失敗後、スコープが元に戻ることを確認
    await waitFor(() => {
      const scope = useChatStore.getState().threads.get('thread-rollback')?.scope
      expect(scope?.courseSlug).toBe('original-course')
    })

    fetchSpy.mockRestore()
  })

  it('ensureStoreThread で citations がストアに引き継がれる', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/threads/thread-cite') && !url.includes('?')) {
        // PATCH: 成功
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/threads/{thread_id}') {
        return Promise.resolve(
          mockResponse({
            id: 'thread-cite',
            title: 'テスト',
            messages: [
              {
                id: 'msg-1',
                role: 'user',
                content: '質問',
                citations: [],
                references: [],
                sent_at: '2026-01-01T00:00:00Z',
              },
              {
                id: 'msg-2',
                role: 'assistant',
                content: '回答',
                citations: [
                  {
                    source_type: 'material',
                    media_type: 'pdf',
                    title: 'スライド1',
                    excerpt: '抜粋テキスト',
                    material_id: 'mat-1',
                    page_number: 3,
                  },
                ],
                references: [],
                sent_at: '2026-01-01T00:00:01Z',
              },
            ],
          })
        )
      }
      if (url === '/v1/users/me/courses') {
        return Promise.resolve(
          mockResponse([
            {
              slug: 'llm-2026s',
              title: 'LLM講座',
              lectures: [{ slug: 'lec-01', title: '第1回' }],
            },
          ])
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderChatPage('thread-cite')

    // サーバーデータが表示されるまで待つ
    await waitFor(() => {
      expect(screen.getByText('回答')).toBeInTheDocument()
    })

    // スコープ変更で ensureStoreThread() を発火
    const onCourseClick = lastChatScreenProps.onCourseClick as (slug: string) => void
    await act(async () => {
      onCourseClick('llm-2026s')
    })

    // ストアに hydrate されたメッセージの citations を検証
    const storeThread = useChatStore.getState().threads.get('thread-cite')
    expect(storeThread).toBeDefined()
    const assistantMsg = storeThread!.messages.find((m) => m.id === 'msg-2')
    expect(assistantMsg?.citations).toHaveLength(1)
    expect(assistantMsg!.citations![0]).toEqual({
      sourceType: 'material',
      mediaType: 'pdf',
      title: 'スライド1',
      excerpt: '抜粋テキスト',
      materialId: 'mat-1',
      pageNumber: 3,
    })

    fetchSpy.mockRestore()
  })

  it('引用元クリックでプレビューモーダルが表示・閉じられる', async () => {
    useChatStore
      .getState()
      .setMessages('thread-preview', [
        { id: 'msg-1', role: 'user', content: 'hello', timestamp: 1000 },
      ])

    renderChatPage('thread-preview')

    await waitFor(() => {
      expect(screen.getByText('hello')).toBeInTheDocument()
    })

    // onCitationClick を呼び出してモーダルを開く
    const onCitationClick = lastChatScreenProps.onCitationClick as (source: {
      title: string
      excerpt: string
      materialId: string
      pageNumber?: number
    }) => void
    act(() => {
      onCitationClick({
        title: 'テスト教材',
        excerpt: '引用テキスト',
        materialId: 'mat-1',
        pageNumber: 5,
      })
    })

    // モーダルにタイトルと excerpt が表示される
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('テスト教材')).toBeInTheDocument()
    expect(within(dialog).getByText('引用テキスト')).toBeInTheDocument()
    expect(within(dialog).getByTestId('material-preview')).toBeInTheDocument()
  })

  it('初回フィードバック送信: SSE で配信された messageId を用いてフィードバックが成功する', async () => {
    // このテストは「SSE ストリーミング直後に Good ボタンを押す」シナリオで、
    // thread refetch に頼らずに BE の DB external_id と一致する messageId が
    // assistant message.id として保持されていることを保証する（初回 404 再発防止）。
    const sseMessageId = '11111111-2222-3333-4444-555555555555'
    const serverThreadId = '99999999-aaaa-bbbb-cccc-dddddddddddd'

    function encode(event: unknown) {
      return `data: ${JSON.stringify(event)}\n\n`
    }

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      const method = typeof input === 'string' ? 'GET' : (input as Request).method

      if (url.includes('/v1/chat') && method === 'POST') {
        const encoder = new TextEncoder()
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(encode({ type: 'start', messageId: sseMessageId })))
            controller.enqueue(
              encoder.encode(
                encode({
                  type: 'data-thread',
                  data: { threadId: serverThreadId, requestToken: 'req-initial' },
                })
              )
            )
            controller.enqueue(encoder.encode(encode({ type: 'start-step' })))
            controller.enqueue(encoder.encode(encode({ type: 'text-start', id: 'tp-1' })))
            controller.enqueue(
              encoder.encode(encode({ type: 'text-delta', id: 'tp-1', delta: '回答本文' }))
            )
            controller.enqueue(encoder.encode(encode({ type: 'text-end', id: 'tp-1' })))
            controller.enqueue(encoder.encode(encode({ type: 'finish-step' })))
            controller.enqueue(encoder.encode(encode({ type: 'finish', reason: 'stop' })))
            controller.enqueue(encoder.encode('data: [DONE]\n\n'))
            controller.close()
          },
        })
        return new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      }

      if (url.includes(`/v1/messages/${sseMessageId}/feedback`) && method === 'PUT') {
        return new Response(null, { status: 204 })
      }

      // 誤って `/v1/threads/{thread_id}` 詳細を fetch したらテスト失敗させる
      // （パス末尾に threadId がある、または末尾にクエリ付きでぶら下がっている形だけを検知）
      const threadDetailPattern = new RegExp(`/v1/threads/${serverThreadId}(?:[/?].*)?$`)
      if (threadDetailPattern.test(url)) {
        throw new Error(`thread detail refetch は行わずに feedback できるべき: ${url}`)
      }

      return new Response(JSON.stringify(null), { status: 200 })
    })

    // serverThreadId でレンダーし、onSubmit → sendMessage → SSE 受信を経て
    // assistant message.id が start.messageId に確定する流れを再現する
    // （thread 詳細 refetch に頼らず feedback API を叩く）。
    useChatStore.setState({ threads: new Map() })
    useChatStore
      .getState()
      .setMessages(serverThreadId, [
        { id: 'user-msg-1', role: 'user', content: '質問文', timestamp: Date.now() },
      ])

    renderChatPage(serverThreadId)

    await waitFor(() => {
      expect(screen.getByText('質問文')).toBeInTheDocument()
    })

    // ChatPage 経由で sendMessage を走らせ、SSE を流す
    const onSubmit = lastChatScreenProps.onSubmit as (text: string) => void
    await act(async () => {
      onSubmit('続けて質問')
    })

    // ストリーム完了 → assistant message.id == sseMessageId であること
    await waitFor(() => {
      const entry = useChatStore.getState().threads.get(serverThreadId)
      const assistant = entry?.messages.find((m) => m.role === 'assistant')
      expect(assistant?.id).toBe(sseMessageId)
    })

    // Good ボタン相当（onFeedback コールバック）を呼ぶ
    const onFeedback = lastChatScreenProps.onFeedback as (
      messageId: string,
      next: 'good' | 'bad' | null
    ) => Promise<void>
    await act(async () => {
      await onFeedback(sseMessageId, 'good')
    })

    // PUT /v1/messages/{sseMessageId}/feedback が呼ばれたこと
    const putCalls = fetchSpy.mock.calls.filter((call) => {
      const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
      const method = typeof call[0] === 'string' ? 'GET' : (call[0] as Request).method
      return url.includes(`/v1/messages/${sseMessageId}/feedback`) && method === 'PUT'
    })
    expect(putCalls.length).toBeGreaterThanOrEqual(1)

    // ストアの feedback が 'good' に更新されている
    const storeEntry = useChatStore.getState().threads.get(serverThreadId)!
    const assistantMsg = storeEntry.messages.find((m) => m.role === 'assistant')
    expect(assistantMsg?.feedback).toBe('good')

    fetchSpy.mockRestore()
  })

  it('onFeedback: PUT 成功時にストアが更新される', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/messages/msg-2/feedback')) {
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore.getState().setMessages('thread-fb', [
      { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
      { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
    ])

    renderChatPage('thread-fb')

    await waitFor(() => {
      expect(screen.getByText('回答')).toBeInTheDocument()
    })

    const onFeedback = lastChatScreenProps.onFeedback as (
      messageId: string,
      next: 'good' | 'bad' | null
    ) => Promise<void>

    await act(async () => {
      await onFeedback('msg-2', 'good')
    })

    expect(useChatStore.getState().threads.get('thread-fb')!.messages[1].feedback).toBe('good')

    const putCalls = fetchSpy.mock.calls.filter((call) => {
      const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
      return url.includes('/v1/messages/msg-2/feedback')
    })
    expect(putCalls.length).toBeGreaterThanOrEqual(1)

    fetchSpy.mockRestore()
  })

  it('onFeedback: 失敗時にストアの feedback がロールバックされる', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/messages/msg-2/feedback')) {
        return new Response('Internal Server Error', { status: 500 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore.getState().setMessages('thread-fb-rb', [
      { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
      { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
    ])

    renderChatPage('thread-fb-rb')

    await waitFor(() => {
      expect(screen.getByText('回答')).toBeInTheDocument()
    })

    const onFeedback = lastChatScreenProps.onFeedback as (
      messageId: string,
      next: 'good' | 'bad' | null
    ) => Promise<void>

    await act(async () => {
      await onFeedback('msg-2', 'good')
    })

    // ロールバック後、feedback は null に戻る
    expect(useChatStore.getState().threads.get('thread-fb-rb')!.messages[1].feedback).toBeNull()

    fetchSpy.mockRestore()
  })

  it('onFeedback: DELETE(null) で未指定状態に戻せる', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      const method = typeof input === 'string' ? 'GET' : (input as Request).method
      if (url.includes('/v1/messages/msg-2/feedback') && method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore.getState().setMessages('thread-fb-del', [
      { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
      { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: 'good' },
    ])

    renderChatPage('thread-fb-del')

    await waitFor(() => {
      expect(screen.getByText('回答')).toBeInTheDocument()
    })

    const onFeedback = lastChatScreenProps.onFeedback as (
      messageId: string,
      next: 'good' | 'bad' | null
    ) => Promise<void>

    await act(async () => {
      await onFeedback('msg-2', null)
    })

    expect(useChatStore.getState().threads.get('thread-fb-del')!.messages[1].feedback).toBeNull()
    fetchSpy.mockRestore()
  })

  it('onFeedback: SSE エラーはバナー、feedback エラーはダイアログへ分ける', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : (input as Request).url
      if (url.includes('/v1/messages/msg-2/feedback')) {
        return new Response('Internal Server Error', { status: 500 })
      }
      return new Response(JSON.stringify(null), { status: 200 })
    })

    useChatStore.getState().setMessages('thread-combined-error', [
      { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
      { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
    ])
    useChatStore.getState().setThreadError('thread-combined-error', 'SSE エラー')

    renderChatPage('thread-combined-error')

    await waitFor(() => {
      expect(screen.getByText('回答')).toBeInTheDocument()
    })

    const onFeedback = lastChatScreenProps.onFeedback as (
      messageId: string,
      next: 'good' | 'bad' | null
    ) => Promise<void>

    await act(async () => {
      await onFeedback('msg-2', 'good')
    })

    await waitFor(() => {
      expect(lastChatScreenProps.error).toBe('SSE エラー')
      expect(lastChatScreenProps.operationError).toMatchObject({
        message: expect.stringContaining('フィードバックの保存に失敗しました'),
      })
    })

    fetchSpy.mockRestore()
  })

  describe('アナリティクス', () => {
    it('既存スレッドへの送信で chat_message_send イベント(existing)を送信する', async () => {
      useChatStore
        .getState()
        .setMessages('thread-analytics', [
          { id: 'msg-1', role: 'user', content: 'テスト', timestamp: 1000 },
        ])
      useChatStore.getState().setScope('thread-analytics', {
        type: 'course',
        courseSlug: 'llm-2026s',
        label: 'LLM講座',
      })

      renderChatPage('thread-analytics')

      await waitFor(() => {
        expect(screen.getByText('テスト')).toBeInTheDocument()
      })

      const onSubmit = lastChatScreenProps.onSubmit as (text: string) => void
      act(() => {
        onSubmit('こんにちは')
      })

      expect(mockTrackEvent).toHaveBeenCalledWith('chat_message_send', {
        screen_name: 'chat_thread',
        thread_kind: 'existing',
        thread_id: 'thread-analytics',
        scope_type: 'course',
        course_slug: 'llm-2026s',
        attached_material_count: 0,
        message_length: 5,
      })

      // course スコープのため lecture_slug は送信しない
      const call = mockTrackEvent.mock.calls.find(
        ([name]: [string]) => name === 'chat_message_send'
      )!
      const params = call[1] as Record<string, unknown>
      expect(Object.keys(params)).not.toContain('lecture_slug')
    })

    it('スコープなしの既存スレッド送信で scope_type が none になる', async () => {
      useChatStore
        .getState()
        .setMessages('thread-noscope-analytics', [
          { id: 'msg-1', role: 'user', content: 'test', timestamp: 1000 },
        ])

      renderChatPage('thread-noscope-analytics')

      await waitFor(() => {
        expect(screen.getByText('test')).toBeInTheDocument()
      })

      const onSubmit = lastChatScreenProps.onSubmit as (text: string) => void
      act(() => {
        onSubmit('メッセージ')
      })

      const call = mockTrackEvent.mock.calls.find(
        ([name]: [string]) => name === 'chat_message_send'
      )
      expect(call).toBeDefined()
      expect(call[1]).toMatchObject({
        thread_kind: 'existing',
        scope_type: 'none',
      })
    })
  })

  it('coursesデータがスコープPopover用にChatScreenに渡される', async () => {
    useChatStore
      .getState()
      .setMessages('thread-courses', [
        { id: 'msg-1', role: 'user', content: 'test', timestamp: 1000 },
      ])

    renderChatPage('thread-courses')

    await waitFor(() => {
      expect(screen.getByText('test')).toBeInTheDocument()
    })

    // useQuery は非同期なので courses が渡されるまで待つ
    await waitFor(() => {
      const courses = lastChatScreenProps.courses as Array<{
        slug: string
        title: string
        lectures: unknown[]
      }>
      expect(courses).toHaveLength(1)
      expect(courses[0].slug).toBe('llm-2026s')
      expect(courses[0].lectures).toHaveLength(1)
    })
  })

  describe('講師への質問（Story 1）', () => {
    type InstructorQuestionConfig = {
      canAskInstructor: boolean
      disabledReason?: string
      submitted?: boolean
      onSubmit: (messageId: string, questionText: string) => Promise<void>
    }

    it('送信すると確認ビューになり、タイムラインにステータス行が出て再送信できなくなる', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url.includes('/instructor-questions')) {
          return new Response(
            JSON.stringify({
              instructor_question: {
                id: 'iq-1',
                status: 'open',
                scope: { type: 'course', course_slug: 'llm-2026s' },
                question_text: '講師に確認したいです',
                answer_text: null,
                asked_at: '2026-01-01T00:00:05Z',
                answered_at: null,
                answer_read_at: null,
              },
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify(null), { status: 200 })
      })

      useChatStore.getState().setMessages('thread-iq', [
        { id: 'msg-1', role: 'user', content: '質問', timestamp: 1000 },
        { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
      ])
      useChatStore
        .getState()
        .setScope('thread-iq', { type: 'course', courseSlug: 'llm-2026s', label: 'LLM講座' })

      renderChatPage('thread-iq')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())
      // コース詳細が有効と確認できてボタンが出るのを待つ
      await waitFor(() => expect(lastChatScreenProps.instructorQuestion).toBeDefined())

      const before = lastChatScreenProps.instructorQuestion as InstructorQuestionConfig
      expect(before.canAskInstructor).toBe(true)

      await act(async () => {
        await before.onSubmit('msg-2', '講師に確認したいです')
      })

      // ストアに追加され、確認ビュー + 1スレッド1オープンで送信不可になる
      expect(useChatStore.getState().threads.get('thread-iq')!.instructorQuestions).toHaveLength(1)
      const after = lastChatScreenProps.instructorQuestion as InstructorQuestionConfig
      expect(after.submitted).toBe(true)
      expect(after.canAskInstructor).toBe(false)

      // タイムラインに「送りました」ステータス行が差し込まれる
      const messages = lastChatScreenProps.messages as Array<{ role: string }>
      expect(messages.some((m) => m.role === 'instructor_question_status')).toBe(true)

      // 送信 API が呼ばれている
      const postCalls = fetchSpy.mock.calls.filter((call) => {
        const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
        return url.includes('/instructor-questions')
      })
      expect(postCalls.length).toBe(1)

      fetchSpy.mockRestore()
    })

    it('スコープ未設定のスレッドでは送信できず、理由が示される', async () => {
      useChatStore
        .getState()
        .setMessages('thread-noscope', [
          { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
        ])
      // scope は null のまま

      renderChatPage('thread-noscope')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())

      const iq = lastChatScreenProps.instructorQuestion as InstructorQuestionConfig
      expect(iq.canAskInstructor).toBe(false)
      expect(iq.disabledReason).toBeTruthy()
    })

    it('既にオープンな質問があると送信できず、ステータス行が出る', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/threads/{thread_id}') {
          return Promise.resolve(
            mockResponse({
              id: 'thread-open',
              title: 'テスト',
              scope: { type: 'course', course_slug: 'llm-2026s' },
              messages: [
                {
                  id: 'msg-2',
                  role: 'assistant',
                  content: '回答です',
                  citations: [],
                  references: [],
                  sent_at: '2026-01-01T00:00:01Z',
                },
              ],
              instructor_questions: [
                {
                  id: 'iq-existing',
                  status: 'open',
                  scope: { type: 'course', course_slug: 'llm-2026s' },
                  question_text: '前の質問',
                  answer_text: null,
                  asked_at: '2026-01-01T00:00:02Z',
                  answered_at: null,
                  answer_read_at: null,
                },
              ],
            })
          )
        }
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([{ slug: 'llm-2026s', title: 'LLM講座', lectures: [] }])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderChatPage('thread-open')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())
      // コース詳細が有効と確認できてボタンが出るのを待つ（オープンな質問があるので送信は不可）
      await waitFor(() => expect(lastChatScreenProps.instructorQuestion).toBeDefined())

      const iq = lastChatScreenProps.instructorQuestion as InstructorQuestionConfig
      expect(iq.canAskInstructor).toBe(false)
      expect(iq.disabledReason).toBeTruthy()

      const messages = lastChatScreenProps.messages as Array<{ role: string }>
      expect(messages.some((m) => m.role === 'instructor_question_status')).toBe(true)
    })

    it('講師への質問が無効なコースのスコープではボタンを出さない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: false,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([{ slug: 'llm-2026s', title: 'LLM講座', lectures: [] }])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      useChatStore
        .getState()
        .setMessages('thread-disabled', [
          { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
        ])
      useChatStore
        .getState()
        .setScope('thread-disabled', { type: 'course', courseSlug: 'llm-2026s', label: 'LLM講座' })

      renderChatPage('thread-disabled')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())

      // コースが opt-out なら instructorQuestion config 自体を渡さない（ボタン非表示）
      await waitFor(() => {
        expect(lastChatScreenProps.instructorQuestion).toBeUndefined()
      })
    })

    it('回答済みの質問は「送りました」と「届きました」の両方が時系列で出る', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/threads/{thread_id}') {
          return Promise.resolve(
            mockResponse({
              id: 'thread-answered',
              title: 'テスト',
              scope: { type: 'course', course_slug: 'llm-2026s' },
              messages: [
                {
                  id: 'msg-2',
                  role: 'assistant',
                  content: '回答です',
                  citations: [],
                  references: [],
                  sent_at: '2026-01-01T00:00:01Z',
                },
              ],
              instructor_questions: [
                {
                  id: 'iq-closed',
                  status: 'closed',
                  scope: { type: 'course', course_slug: 'llm-2026s' },
                  question_text: '質問',
                  answer_text: '講師の回答',
                  asked_at: '2026-01-01T00:00:02Z',
                  answered_at: '2026-01-01T00:00:09Z',
                  answer_read_at: null,
                },
                {
                  id: 'iq-closed-2',
                  status: 'closed',
                  scope: { type: 'course', course_slug: 'llm-2026s' },
                  question_text: '二つ目の質問',
                  answer_text: '二つ目の回答',
                  asked_at: '2026-01-01T00:00:12Z',
                  answered_at: '2026-01-01T00:00:19Z',
                  answer_read_at: null,
                },
              ],
            })
          )
        }
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([{ slug: 'llm-2026s', title: 'LLM講座', lectures: [] }])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderChatPage('thread-answered')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())

      const messages = lastChatScreenProps.messages as Array<{
        role: string
        instructorQuestionStatus?: string
      }>
      const statuses = messages
        .filter((m) => m.role === 'instructor_question_status')
        .map((m) => m.instructorQuestionStatus)
      expect(statuses).toContain('sent')
      expect(statuses).toContain('answered')
    })

    it('コース詳細の取得前は送信ボタンを出さず、取得後に有効なら出す', async () => {
      let resolveCourse!: (value: ReturnType<typeof mockResponse>) => void
      const coursePending = new Promise<ReturnType<typeof mockResponse>>((resolve) => {
        resolveCourse = resolve
      })
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return coursePending
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([{ slug: 'llm-2026s', title: 'LLM講座', lectures: [] }])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      useChatStore
        .getState()
        .setMessages('thread-loading', [
          { id: 'msg-2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
        ])
      useChatStore
        .getState()
        .setScope('thread-loading', { type: 'course', courseSlug: 'llm-2026s', label: 'LLM講座' })

      renderChatPage('thread-loading')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())

      // コース詳細の取得前は許可が未確認なのでボタンを出さない（取得前に送信できる穴を塞ぐ）
      expect(lastChatScreenProps.instructorQuestion).toBeUndefined()

      // 取得後に有効と分かったらボタンが出て送信可能になる
      await act(async () => {
        resolveCourse(
          mockResponse({
            slug: 'llm-2026s',
            title: 'LLM講座',
            start_date: null,
            instructor_question_enabled: true,
          })
        )
      })
      await waitFor(() => {
        const iq = lastChatScreenProps.instructorQuestion as InstructorQuestionConfig | undefined
        expect(iq).toBeDefined()
        expect(iq!.canAskInstructor).toBe(true)
      })
    })
  })

  describe('講師からの回答の受領（Story 4）', () => {
    type DetailConfig = {
      open: boolean
      onOpen: (id: string) => void
      detail: { id: string; status: string; question: string; answer?: string } | null
    }

    function mockAnsweredThread() {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/threads/{thread_id}') {
          return Promise.resolve(
            mockResponse({
              id: 'thread-answered',
              title: 'テスト',
              scope: { type: 'course', course_slug: 'llm-2026s' },
              messages: [
                {
                  id: 'msg-2',
                  role: 'assistant',
                  content: '回答です',
                  citations: [],
                  references: [],
                  sent_at: '2026-01-01T00:00:01Z',
                },
              ],
              instructor_questions: [
                {
                  id: 'iq-closed',
                  status: 'closed',
                  scope: { type: 'course', course_slug: 'llm-2026s' },
                  question_text: '質問',
                  answer_text: '講師の回答',
                  asked_at: '2026-01-01T00:00:02Z',
                  answered_at: '2026-01-01T00:00:09Z',
                  answer_read_at: null,
                },
                {
                  id: 'iq-closed-2',
                  status: 'closed',
                  scope: { type: 'course', course_slug: 'llm-2026s' },
                  question_text: '二つ目の質問',
                  answer_text: '二つ目の回答',
                  asked_at: '2026-01-01T00:00:12Z',
                  answered_at: '2026-01-01T00:00:19Z',
                  answer_read_at: null,
                },
              ],
            })
          )
        }
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([{ slug: 'llm-2026s', title: 'LLM講座', lectures: [] }])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })
    }

    function readCallCount(fetchSpy: ReturnType<typeof vi.spyOn>): number {
      return fetchSpy.mock.calls.filter((call) => {
        const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
        return url.includes('/instructor-questions/iq-closed/read')
      }).length
    }

    it('回答済みの質問の詳細パネルを開くと回答が表示され、既読化APIが呼ばれる', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url.includes('/read')) return new Response(null, { status: 204 })
        return new Response(JSON.stringify(null), { status: 200 })
      })
      mockAnsweredThread()

      renderChatPage('thread-answered')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())
      await waitFor(() => expect(lastChatScreenProps.instructorQuestionDetail).toBeDefined())

      // パネルは初期状態では閉じている（スレッドを開いただけでは既読化しない）
      expect((lastChatScreenProps.instructorQuestionDetail as DetailConfig).open).toBe(false)
      expect(readCallCount(fetchSpy)).toBe(0)

      // ステータス行クリックで詳細パネルを開く
      await act(async () => {
        ;(lastChatScreenProps.instructorQuestionDetail as DetailConfig).onOpen('iq-closed')
      })

      // 質問と回答がセットで表示される
      await waitFor(() => {
        const d = (lastChatScreenProps.instructorQuestionDetail as DetailConfig).detail
        expect(d?.id).toBe('iq-closed')
        expect(d?.status).toBe('answered')
        expect(d?.answer).toBe('講師の回答')
      })

      // 既読化 API が一度呼ばれる
      await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))

      fetchSpy.mockRestore()
    })

    it('スレッドを開くだけ（パネル未オープン）では既読化APIは呼ばれない', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url.includes('/read')) return new Response(null, { status: 204 })
        return new Response(JSON.stringify(null), { status: 200 })
      })
      mockAnsweredThread()

      renderChatPage('thread-answered')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())
      await waitFor(() => expect(lastChatScreenProps.instructorQuestionDetail).toBeDefined())

      expect(readCallCount(fetchSpy)).toBe(0)

      fetchSpy.mockRestore()
    })

    it('パネルを開いたまま別の質問を開くと選択が切り替わる（URL が SoT）', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url.includes('/read')) return new Response(null, { status: 204 })
        return new Response(JSON.stringify(null), { status: 200 })
      })
      mockAnsweredThread()

      renderChatPage('thread-answered')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())
      await waitFor(() => expect(lastChatScreenProps.instructorQuestionDetail).toBeDefined())

      // 1つ目の質問を開く
      await act(async () => {
        ;(lastChatScreenProps.instructorQuestionDetail as DetailConfig).onOpen('iq-closed')
      })
      await waitFor(() => {
        expect((lastChatScreenProps.instructorQuestionDetail as DetailConfig).detail?.id).toBe(
          'iq-closed'
        )
      })

      // パネルを開いたまま2つ目の質問を開く（サイドバーから別質問を選ぶ操作に相当）。
      // URL を SoT にしたことで、古い選択に引きずられず切り替わる。
      await act(async () => {
        ;(lastChatScreenProps.instructorQuestionDetail as DetailConfig).onOpen('iq-closed-2')
      })
      await waitFor(() => {
        const d = (lastChatScreenProps.instructorQuestionDetail as DetailConfig).detail
        expect(d?.id).toBe('iq-closed-2')
        expect(d?.answer).toBe('二つ目の回答')
      })

      fetchSpy.mockRestore()
    })

    it('ストアに古い未回答が残っていてもサーバの回答済みを反映し既読化する（リロード不要）', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : (input as Request).url
        if (url.includes('/read')) return new Response(null, { status: 204 })
        return new Response(JSON.stringify(null), { status: 200 })
      })
      mockAnsweredThread() // サーバは iq-closed を回答済み（answer_read_at: null）で返す

      // 送信直後の「未回答（open）・回答なし」状態がストアに残っているケースを再現
      useChatStore.getState().hydrateThread(
        'thread-answered',
        [
          {
            id: 'msg-2',
            role: 'assistant',
            content: '回答です',
            timestamp: 1000,
            feedback: null,
          },
        ],
        { type: 'course', courseSlug: 'llm-2026s', label: 'LLM講座' },
        [
          {
            id: 'iq-closed',
            status: 'open',
            questionText: '質問',
            answerText: null,
            askedAt: 2000,
            answeredAt: null,
            answerReadAt: null,
          },
        ]
      )

      renderChatPage('thread-answered')
      await waitFor(() => expect(screen.getByText('回答です')).toBeInTheDocument())
      await waitFor(() => expect(lastChatScreenProps.instructorQuestionDetail).toBeDefined())

      // サーバ反映後にステータス行を開くと、ストアの古い open ではなくサーバの回答済みが出る
      await act(async () => {
        ;(lastChatScreenProps.instructorQuestionDetail as DetailConfig).onOpen('iq-closed')
      })
      await waitFor(() => {
        const d = (lastChatScreenProps.instructorQuestionDetail as DetailConfig).detail
        expect(d?.status).toBe('answered')
        expect(d?.answer).toBe('講師の回答')
      })
      // 既読化 API も呼ばれる（リロード不要で既読になる）
      await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))

      fetchSpy.mockRestore()
    })
  })

  describe('講義スコープの受付状態による送信制御（Story 6）', () => {
    type IQProps = { canAskInstructor: boolean; disabledReason?: string }

    /** 講義スコープのスレッドを作り renderChatPage する共通セットアップ */
    function setupLectureScope(threadId: string) {
      useChatStore
        .getState()
        .setMessages(threadId, [
          { id: 'msg-1', role: 'assistant', content: '回答', timestamp: 1000, feedback: null },
        ])
      useChatStore.getState().setScope(threadId, {
        type: 'lecture',
        courseSlug: 'llm-2026s',
        lectureSlug: 'lec-01',
        label: '第1回',
      })
      renderChatPage(threadId)
    }

    it('excluded=true の講義スコープでは送信不可、除外理由が表示される', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
            })
          )
        }
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'lec-01',
              title: '第1回',
              scheduled_at: '2026-04-08T10:00:00+09:00',
              topics: [],
              is_quiz_available: false,
              instructor_question_excluded: true,
              instructor_question_opens_at: null,
              instructor_question_closes_at: null,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([
              {
                slug: 'llm-2026s',
                title: 'LLM講座',
                lectures: [{ slug: 'lec-01', title: '第1回' }],
              },
            ])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      setupLectureScope('thread-excluded')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())
      // コース詳細と講義詳細の両方が届いてからボタンが確定するのを待つ
      await waitFor(() => expect(lastChatScreenProps.instructorQuestion).toBeDefined())

      const iq = lastChatScreenProps.instructorQuestion as IQProps
      expect(iq.canAskInstructor).toBe(false)
      expect(iq.disabledReason).toBe('この回は講師への質問を受け付けていません')
    })

    it('closes_at が過去の講義スコープでは送信不可、受付期間外の理由が表示される', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
            })
          )
        }
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'lec-01',
              title: '第1回',
              scheduled_at: '2020-01-01T10:00:00Z',
              topics: [],
              is_quiz_available: false,
              instructor_question_excluded: false,
              instructor_question_opens_at: null,
              instructor_question_closes_at: '2020-01-08T10:00:00Z', // 過去
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([
              {
                slug: 'llm-2026s',
                title: 'LLM講座',
                lectures: [{ slug: 'lec-01', title: '第1回' }],
              },
            ])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      setupLectureScope('thread-window-closed')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())
      await waitFor(() => expect(lastChatScreenProps.instructorQuestion).toBeDefined())

      const iq = lastChatScreenProps.instructorQuestion as IQProps
      expect(iq.canAskInstructor).toBe(false)
      expect(iq.disabledReason).toBe('現在は講師への質問の受付期間外です')
    })

    it('opens_at/closes_at が null かつ window_days も null → 制限なし → 送信可能', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'llm-2026s',
              title: 'LLM講座',
              start_date: null,
              instructor_question_enabled: true,
              instructor_question_window_days: null,
            })
          )
        }
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}') {
          return Promise.resolve(
            mockResponse({
              slug: 'lec-01',
              title: '第1回',
              scheduled_at: '2026-04-08T10:00:00+09:00',
              topics: [],
              is_quiz_available: false,
              instructor_question_excluded: false,
              instructor_question_opens_at: null,
              instructor_question_closes_at: null,
            })
          )
        }
        if (url === '/v1/users/me/courses') {
          return Promise.resolve(
            mockResponse([
              {
                slug: 'llm-2026s',
                title: 'LLM講座',
                lectures: [{ slug: 'lec-01', title: '第1回' }],
              },
            ])
          )
        }
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      setupLectureScope('thread-window-open')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())
      await waitFor(() => {
        const iq = lastChatScreenProps.instructorQuestion as IQProps | undefined
        expect(iq?.canAskInstructor).toBe(true)
      })
    })

    it('コーススコープでは受付期間判定を受けない（コース有効なら送信可能）', async () => {
      // beforeEach の default mock（instructor_question_enabled: true）をそのまま使う。
      // コーススコープなので講義詳細の取得は発生せず、受付期間チェックも不要。
      useChatStore
        .getState()
        .setMessages('thread-course-scope-only', [
          { id: 'msg-1', role: 'assistant', content: '回答', timestamp: 1000, feedback: null },
        ])
      useChatStore.getState().setScope('thread-course-scope-only', {
        type: 'course',
        courseSlug: 'llm-2026s',
        label: 'LLM講座',
      })

      renderChatPage('thread-course-scope-only')
      await waitFor(() => expect(screen.getByText('回答')).toBeInTheDocument())
      await waitFor(() => {
        const iq = lastChatScreenProps.instructorQuestion as IQProps | undefined
        expect(iq?.canAskInstructor).toBe(true)
      })
    })
  })
})
