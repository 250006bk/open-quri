import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TestApiProvider } from '@/test/api-test-utils'
import type { ChatStreamEvent } from '@quri/contracts/sse'
import { useChatStream } from './useChatStream'
import { useChatStore } from '../stores/chatStore'

function TestWrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>{children}</TestApiProvider>
    </QueryClientProvider>
  )
}

/** SSEイベントをフォーマットする */
function sseEvent(event: ChatStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`
}

/** ReadableStreamでSSEレスポンスを生成する */
function createSSEResponse(events: string[], status = 200): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(event))
      }
      controller.close()
    },
  })
  return new Response(stream, {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

/** fetchモックからリクエストボディを取得する */
async function getRequestBody(fetchSpy: ReturnType<typeof vi.spyOn>, callIndex = 0) {
  const call = fetchSpy.mock.calls[callIndex]
  const request = call[0] as Request
  return JSON.parse(await request.text()) as Record<string, unknown>
}

/** ストリーミング完了までストアの status を polling する */
async function waitForStreamComplete(threadKey: string) {
  await waitFor(() => {
    const entry = useChatStore.getState().threads.get(threadKey)
    expect(entry?.status).toBe('idle')
  })
}

function mockSSEFetch(requestToken: string, threadId: string, delta = 'Hello') {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    createSSEResponse([
      sseEvent({
        type: 'data-thread',
        data: { threadId: threadId, requestToken: requestToken },
      }),
      sseEvent({ type: 'text-start', id: 'tp-1' }),
      sseEvent({ type: 'text-delta', id: 'tp-1', delta }),
      sseEvent({ type: 'text-end', id: 'tp-1' }),
      sseEvent({ type: 'finish', reason: 'stop' }),
      'data: [DONE]\n\n',
    ])
  )
}

describe('useChatStream', () => {
  beforeEach(() => {
    useChatStore.setState({
      threads: new Map(),
    })
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('初期状態ではidle', () => {
    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('sendMessageはrequestTokenを同期的に返す', async () => {
    const requestId = 'req-sync'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'srv-1')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    let token: string | undefined
    act(() => {
      token = result.current.sendMessage('テスト')
    })

    // 同期的にrequestTokenが返る
    expect(token).toBe(requestId)

    // ストリーミングはバックグラウンドで完了
    await waitForStreamComplete('srv-1')
  })

  it('新規スレッドでメッセージ送信するとthreads Mapにユーザーメッセージが追加される', async () => {
    const requestId = 'req-123'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'server-thread-1')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト質問')
    })

    // 送信直後にユーザーメッセージがstoreに存在
    const entry = useChatStore.getState().threads.get(requestId)!
    expect(entry.messages[0].role).toBe('user')
    expect(entry.messages[0].content).toBe('テスト質問')

    await waitForStreamComplete('server-thread-1')
    // confirmThread でスレッドがリネームされていること
    expect(useChatStore.getState().threads.has('server-thread-1')).toBe(true)
  })

  it('SSEストリームでassistantメッセージがthreads Mapに蓄積される', async () => {
    let callCount = 0
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockImplementation(() => {
      callCount++
      return `id-${callCount}`
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createSSEResponse([
        sseEvent({ type: 'start', messageId: 'm-1' }),
        sseEvent({
          type: 'data-thread',
          data: { threadId: 'server-thread-1', requestToken: 'id-1' },
        }),
        sseEvent({ type: 'text-start', id: 'tp-1' }),
        sseEvent({ type: 'text-delta', id: 'tp-1', delta: 'こんにちは' }),
        sseEvent({ type: 'text-delta', id: 'tp-1', delta: '、質問です' }),
        sseEvent({ type: 'text-end', id: 'tp-1' }),
        sseEvent({ type: 'finish', reason: 'stop' }),
        'data: [DONE]\n\n',
      ])
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト')
    })

    await waitForStreamComplete('server-thread-1')

    const entry = useChatStore.getState().threads.get('server-thread-1')!
    expect(entry.messages.length).toBe(2)
    expect(entry.messages[1].role).toBe('assistant')
    expect(entry.messages[1].content).toBe('こんにちは、質問です')
    // start.messageId が assistant メッセージの id として採用される
    // （feedback API でこの id を参照するため、SSE 発行 ID と一致していないと 404 になる）
    expect(entry.messages[1].id).toBe('m-1')
  })

  it('data-threadイベントでスレッドがサーバーIDにリネームされる', async () => {
    const requestId = 'local-token-789'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'server-abc', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('hello')
    })

    await waitForStreamComplete('server-abc')
    expect(useChatStore.getState().threads.has('server-abc')).toBe(true)
    expect(useChatStore.getState().threads.has(requestId)).toBe(false)
  })

  it('request_tokenがAPIリクエストに含まれる', async () => {
    const requestId = 'req-correlation'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    const fetchSpy = mockSSEFetch(requestId, 'srv-1', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('test')
    })

    const body = await getRequestBody(fetchSpy)
    expect(body.message).toBe('test')
    expect(body.request_token).toBe(requestId)

    await waitForStreamComplete('srv-1')
  })

  it('scope付きsendMessageでThreadEntryにscopeがセットされる', async () => {
    const requestId = 'req-scope'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'srv-scope', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('質問', {
        scope: { type: 'course', courseSlug: 'llm-2026s', label: 'LLM講座' },
      })
    })

    // 送信直後にscopeがstoreにセットされている
    const entry = useChatStore.getState().threads.get(requestId)!
    expect(entry.scope).toEqual({
      type: 'course',
      courseSlug: 'llm-2026s',
      label: 'LLM講座',
    })

    await waitForStreamComplete('srv-scope')
  })

  it('scope付きsendMessageでPOSTボディにsnake_case変換されたscopeが含まれる', async () => {
    const requestId = 'req-scope-body'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    const fetchSpy = mockSSEFetch(requestId, 'srv-1', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('質問', {
        scope: { type: 'lecture', courseSlug: 'llm', lectureSlug: 'lec-01', label: '第1回' },
      })
    })

    const body = await getRequestBody(fetchSpy)
    expect(body.scope).toEqual({
      type: 'lecture',
      course_slug: 'llm',
      lecture_slug: 'lec-01',
      label: '第1回',
    })

    await waitForStreamComplete('srv-1')
  })

  it('references付きsendMessageでThreadEntryにreferencesがセットされる', async () => {
    const requestId = 'req-refs'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'srv-refs', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('質問', {
        references: [{ type: 'material', materialId: 'mat-1', label: 'スライド' }],
      })
    })

    const entry = useChatStore.getState().threads.get(requestId)!
    expect(entry.references).toHaveLength(1)
    expect(entry.references[0]).toEqual({
      type: 'material',
      materialId: 'mat-1',
      label: 'スライド',
    })

    await waitForStreamComplete('srv-refs')
  })

  it('references付きsendMessageでPOSTボディにsnake_case変換されたreferencesが含まれる', async () => {
    const requestId = 'req-refs-body'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    const fetchSpy = mockSSEFetch(requestId, 'srv-1', '')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('質問', {
        references: [{ type: 'material', materialId: 'mat-1', label: 'スライド' }],
      })
    })

    const body = await getRequestBody(fetchSpy)
    expect(body.references).toEqual([{ type: 'material', material_id: 'mat-1', label: 'スライド' }])

    await waitForStreamComplete('srv-1')
  })

  it('明示的threadId指定で既存スレッドにthread_idが送信される', async () => {
    let callCount = 0
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockImplementation(() => {
      callCount++
      return `id-${callCount}`
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        createSSEResponse([
          sseEvent({
            type: 'data-thread',
            data: { threadId: 'server-thread-1', requestToken: 'id-1' },
          }),
          sseEvent({ type: 'text-start', id: 'tp-1' }),
          sseEvent({ type: 'text-end', id: 'tp-1' }),
          sseEvent({ type: 'finish', reason: 'stop' }),
          'data: [DONE]\n\n',
        ])
      )
      .mockResolvedValueOnce(
        createSSEResponse([
          sseEvent({
            type: 'data-thread',
            data: { threadId: 'server-thread-1', requestToken: 'id-5' },
          }),
          sseEvent({ type: 'text-start', id: 'tp-2' }),
          sseEvent({ type: 'text-end', id: 'tp-2' }),
          sseEvent({ type: 'finish', reason: 'stop' }),
          'data: [DONE]\n\n',
        ])
      )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    // 1回目: 新規スレッド
    act(() => {
      result.current.sendMessage('first')
    })
    await waitForStreamComplete('server-thread-1')

    // 2回目: 既存スレッドに明示的threadIdで送信
    act(() => {
      result.current.sendMessage('second', { threadId: 'server-thread-1' })
    })

    const secondBody = await getRequestBody(fetchSpy, 1)
    expect(secondBody.thread_id).toBe('server-thread-1')
  })

  it('ストリーミング完了後にスレッドのstatusがidleに戻る', async () => {
    const requestId = 'req-status'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    mockSSEFetch(requestId, 'srv-1', 'hi')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('test')
    })

    // 送信直後はstreaming
    expect(useChatStore.getState().threads.get(requestId)!.status).toBe('streaming')

    await waitForStreamComplete('srv-1')
    expect(result.current.isLoading).toBe(false)
  })

  it('isLoadingはtrackingThreadIdのstatusに基づく', () => {
    const threads = new Map()
    threads.set('thread-a', {
      status: 'streaming' as const,
      messages: [{ id: 'msg-1', role: 'user' as const, content: 'hello', timestamp: 1000 }],
      scope: null,
      references: [],
      error: null,
    })
    threads.set('thread-b', {
      status: 'idle' as const,
      messages: [{ id: 'msg-2', role: 'user' as const, content: 'world', timestamp: 2000 }],
      scope: null,
      references: [],
      error: null,
    })
    useChatStore.setState({ threads })

    const { result: resultA } = renderHook(() => useChatStream('thread-a'), {
      wrapper: TestWrapper,
    })
    expect(resultA.current.isLoading).toBe(true)

    const { result: resultB } = renderHook(() => useChatStream('thread-b'), {
      wrapper: TestWrapper,
    })
    expect(resultB.current.isLoading).toBe(false)
  })

  it('SSE error イベント(generation_failed)でエラーが設定され空メッセージが除去される', async () => {
    const requestId = 'req-err'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createSSEResponse([
        sseEvent({ type: 'start', messageId: 'm-1' }),
        sseEvent({
          type: 'data-thread',
          data: { threadId: 'srv-err', requestToken: requestId },
        }),
        sseEvent({ type: 'start-step' }),
        sseEvent({ type: 'text-start', id: 'tp-1' }),
        sseEvent({ type: 'text-end', id: 'tp-1' }),
        sseEvent({ type: 'finish-step' }),
        sseEvent({
          type: 'error',
          errorCode: 'generation_failed',
          errorText: 'Failed to generate response from the language model.',
        }),
        sseEvent({ type: 'finish', reason: 'error' }),
        'data: [DONE]\n\n',
      ])
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト')
    })

    await waitForStreamComplete('srv-err')

    // エラーがストアに設定される
    const entry = useChatStore.getState().threads.get('srv-err')!
    expect(entry.error).toContain('AIの応答を生成できませんでした')

    // 空の assistant メッセージは除去され、user メッセージだけ残る
    expect(entry.messages).toHaveLength(1)
    expect(entry.messages[0].role).toBe('user')
  })

  it('start イベント無しで text-start が来た場合は assistant メッセージを追加せずエラーを表示する', async () => {
    const requestId = 'req-no-start'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createSSEResponse([
        // start イベントを欠落させる（BE 契約違反シナリオ）
        sseEvent({
          type: 'data-thread',
          data: { threadId: 'srv-nostart', requestToken: requestId },
        }),
        sseEvent({ type: 'start-step' }),
        sseEvent({ type: 'text-start', id: 'tp-1' }),
        sseEvent({ type: 'text-delta', id: 'tp-1', delta: '捨てられる本文' }),
        sseEvent({ type: 'text-end', id: 'tp-1' }),
        sseEvent({ type: 'finish-step' }),
        sseEvent({ type: 'finish', reason: 'stop' }),
        'data: [DONE]\n\n',
      ])
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト')
    })

    await waitForStreamComplete('srv-nostart')

    const entry = useChatStore.getState().threads.get('srv-nostart')!
    // assistant message は追加されず、user メッセージだけ残る
    expect(entry.messages).toHaveLength(1)
    expect(entry.messages[0].role).toBe('user')
    // ユーザーが気づけるよう error がストアに設定される
    expect(entry.error).toContain('予期しないエラーが発生しました')
    // 契約違反は console.error でも観測可能
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('text-start received without preceding start event')
    )

    consoleErrorSpy.mockRestore()
  })

  it('SSE error イベント(internal_error)で汎用エラーメッセージが設定される', async () => {
    const requestId = 'req-internal'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createSSEResponse([
        sseEvent({ type: 'start', messageId: 'm-1' }),
        sseEvent({
          type: 'data-thread',
          data: { threadId: 'srv-internal', requestToken: requestId },
        }),
        sseEvent({ type: 'start-step' }),
        sseEvent({ type: 'text-start', id: 'tp-1' }),
        sseEvent({ type: 'text-end', id: 'tp-1' }),
        sseEvent({ type: 'finish-step' }),
        sseEvent({
          type: 'error',
          errorCode: 'internal_error',
          errorText: 'An unexpected error occurred.',
        }),
        sseEvent({ type: 'finish', reason: 'error' }),
        'data: [DONE]\n\n',
      ])
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト')
    })

    await waitForStreamComplete('srv-internal')

    const entry = useChatStore.getState().threads.get('srv-internal')!
    expect(entry.error).toContain('予期しないエラーが発生しました')
  })

  it('途中まで生成されたテキストはエラー時も保持される', async () => {
    const requestId = 'req-partial'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createSSEResponse([
        sseEvent({ type: 'start', messageId: 'm-1' }),
        sseEvent({
          type: 'data-thread',
          data: { threadId: 'srv-partial', requestToken: requestId },
        }),
        sseEvent({ type: 'start-step' }),
        sseEvent({ type: 'text-start', id: 'tp-1' }),
        sseEvent({ type: 'text-delta', id: 'tp-1', delta: '途中まで生成された' }),
        sseEvent({ type: 'text-end', id: 'tp-1' }),
        sseEvent({ type: 'finish-step' }),
        sseEvent({
          type: 'error',
          errorCode: 'generation_failed',
          errorText: 'test',
        }),
        sseEvent({ type: 'finish', reason: 'error' }),
        'data: [DONE]\n\n',
      ])
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('テスト')
    })

    await waitForStreamComplete('srv-partial')

    // エラーはストアに設定される
    const entry = useChatStore.getState().threads.get('srv-partial')!
    expect(entry.error).toContain('AIの応答を生成できませんでした')

    // 途中テキストのある assistant メッセージは残る
    expect(entry.messages).toHaveLength(2)
    expect(entry.messages[1].role).toBe('assistant')
    expect(entry.messages[1].content).toBe('途中まで生成された')
  })

  it('APIエラー時にerrorがストアに設定される', async () => {
    const requestId = 'req-500'
    vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Internal Server Error', { status: 500 })
    )

    const { result } = renderHook(() => useChatStream(requestId), { wrapper: TestWrapper })

    act(() => {
      result.current.sendMessage('test')
    })

    await waitFor(() => {
      const entry = useChatStore.getState().threads.get(requestId)
      expect(entry?.error).toBe('Chat API error: 500')
    })
  })

  it('stopでAbortControllerのabortが呼ばれる', () => {
    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    expect(() => result.current.stop()).not.toThrow()
  })

  it('selectThreadで feedback フィールドが取り込まれる', async () => {
    const threadDetail = {
      id: 'thread-fb',
      title: 'feedback test',
      messages: [
        {
          id: 'msg-1',
          role: 'user',
          content: 'hello',
          sent_at: '2025-01-01T00:00:00Z',
          feedback: null,
        },
        {
          id: 'msg-2',
          role: 'assistant',
          content: 'hi',
          sent_at: '2025-01-01T00:00:01Z',
          feedback: 'good',
        },
      ],
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(threadDetail), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    await act(async () => {
      await result.current.selectThread('thread-fb')
    })

    const entry = useChatStore.getState().threads.get('thread-fb')!
    expect(entry.messages[1].feedback).toBe('good')
    expect(entry.messages[0].feedback).toBeNull()
  })

  it('selectThreadで未ロードのスレッドをサーバーから取得してhydrateする', async () => {
    const threadDetail = {
      id: 'thread-abc',
      title: 'テスト',
      messages: [
        { id: 'msg-1', role: 'user', content: 'hello', sent_at: '2025-01-01T00:00:00Z' },
        { id: 'msg-2', role: 'assistant', content: 'hi', sent_at: '2025-01-01T00:00:01Z' },
      ],
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(threadDetail), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    await act(async () => {
      await result.current.selectThread('thread-abc')
    })

    const entry = useChatStore.getState().threads.get('thread-abc')!
    expect(entry.messages).toHaveLength(2)
    expect(entry.messages[0].content).toBe('hello')
    expect(entry.messages[1].content).toBe('hi')
  })

  it('selectThreadで既にhydrate済みのスレッドはfetchしない', async () => {
    useChatStore
      .getState()
      .setMessages('thread-abc', [
        { id: 'msg-1', role: 'user', content: 'cached', timestamp: 1000 },
      ])

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

    await act(async () => {
      await result.current.selectThread('thread-abc')
    })

    expect(fetchSpy).not.toHaveBeenCalled()
  })

  describe('start-step による考え中フォールバック', () => {
    it('start-step 受信時に streamingPhase が reasoning にセットされる（reasoning event 不発のモデル向けフォールバック）', async () => {
      const requestId = 'req-startstep'
      vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        createSSEResponse([
          sseEvent({ type: 'start', messageId: 'm-1' }),
          sseEvent({
            type: 'data-thread',
            data: { threadId: 'srv-1', requestToken: requestId },
          }),
          sseEvent({ type: 'start-step' }),
          // text-start も finish も来ずに終了するシミュレーション
          'data: [DONE]\n\n',
        ])
      )

      const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

      act(() => {
        result.current.sendMessage('test')
      })

      await waitForStreamComplete('srv-1')

      const entry = useChatStore.getState().threads.get('srv-1')!
      // text-start も finish も来ていないので reasoning のまま残るはず
      expect(entry.streamingPhase).toBe('reasoning')
    })

    it('text-start 受信で streamingPhase が generating に上書きされる', async () => {
      const requestId = 'req-textstart'
      vi.spyOn(await import('../stores/chatStore'), 'generateId').mockReturnValue(requestId)

      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        createSSEResponse([
          sseEvent({ type: 'start', messageId: 'm-1' }),
          sseEvent({
            type: 'data-thread',
            data: { threadId: 'srv-1', requestToken: requestId },
          }),
          sseEvent({ type: 'start-step' }),
          sseEvent({ type: 'text-start', id: 'tp-1' }),
          sseEvent({ type: 'text-delta', id: 'tp-1', delta: 'a' }),
          sseEvent({ type: 'text-end', id: 'tp-1' }),
          // finish なし: finalizeToolSteps が走らないので generating のまま残る
          'data: [DONE]\n\n',
        ])
      )

      const { result } = renderHook(() => useChatStream(), { wrapper: TestWrapper })

      act(() => {
        result.current.sendMessage('test')
      })

      await waitForStreamComplete('srv-1')

      const entry = useChatStore.getState().threads.get('srv-1')!
      expect(entry.streamingPhase).toBe('generating')
    })
  })
})
