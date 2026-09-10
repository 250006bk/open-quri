import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { type ReactNode, useLayoutEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TestApiProvider } from '@/test/api-test-utils'
import { t } from '@/i18n/messages'
import { useMessageFeedback } from './useMessageFeedback'
import { useChatStore } from '../stores/chatStore'

const THREAD_ID = 'thread-1'
const MESSAGE_ID = 'msg-1'

let queryClient: QueryClient

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>{children}</TestApiProvider>
    </QueryClientProvider>
  )
}

/** フィードバック対象のメッセージが 1 件あるスレッドをストアに用意する */
function seedThread(feedback: 'good' | 'bad' | null = null) {
  useChatStore
    .getState()
    .setMessages(THREAD_ID, [
      { id: MESSAGE_ID, role: 'assistant', content: '回答', timestamp: 1000, feedback },
    ])
}

function storedFeedback() {
  return useChatStore.getState().threads.get(THREAD_ID)?.messages[0].feedback ?? null
}

/** API がエラー本文（FastAPI の detail）を返す 5xx。openapi-fetch はこれを error として返す。 */
function errorResponse() {
  return new Response(JSON.stringify({ detail: 'internal error' }), {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** feedback API を呼んだリクエストだけを抜き出す */
function feedbackCalls(fetchSpy: ReturnType<typeof vi.spyOn>) {
  return fetchSpy.mock.calls.filter((call) => {
    const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
    return url.includes(`/v1/messages/${MESSAGE_ID}/feedback`)
  })
}

describe('useMessageFeedback', () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('good を付けるとストアを楽観更新し、PUT で保存する', async () => {
    seedThread()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'good')
    })

    expect(storedFeedback()).toBe('good')
    const calls = feedbackCalls(fetchSpy)
    expect(calls).toHaveLength(1)
    const request = calls[0][0] as Request
    expect(request.method).toBe('PUT')
    await expect(request.clone().json()).resolves.toEqual({ type: 'good' })
  })

  it('解除（next=null）は DELETE で保存する', async () => {
    seedThread('good')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, null)
    })

    expect(storedFeedback()).toBeNull()
    expect((feedbackCalls(fetchSpy)[0][0] as Request).method).toBe('DELETE')
  })

  it('保存に失敗すると元の値へロールバックし、エラーメッセージを出す', async () => {
    seedThread('good')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse())
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'bad')
    })

    expect(storedFeedback()).toBe('good')
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))

    act(() => result.current.dismissFeedbackError())
    expect(result.current.feedbackError).toBeNull()
  })

  it('本文が空の 5xx でも失敗として扱いロールバックする', async () => {
    seedThread('good')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 500 }))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'bad')
    })

    expect(storedFeedback()).toBe('good')
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))
  })

  it('ネットワークエラー（reject）でもロールバックする', async () => {
    seedThread(null)
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'good')
    })

    expect(storedFeedback()).toBeNull()
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))
  })

  it('保存中は pendingFeedbackMessageIds に載り、完了で外れる', async () => {
    seedThread()
    let release: (value: Response) => void = () => {}
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((resolve) => {
        release = resolve
      })
    )

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleFeedback(MESSAGE_ID, 'good')
    })

    await waitFor(() => expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(true))

    await act(async () => {
      release(new Response(null, { status: 204 }))
      await pending
    })

    expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(false)
  })

  it('保存中の同じメッセージへの連打は追加リクエストを出さない', async () => {
    seedThread()
    let release: (value: Response) => void = () => {}
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((resolve) => {
        release = resolve
      })
    )

    const { result } = renderHook(() => useMessageFeedback({ threadId: THREAD_ID }), {
      wrapper: Wrapper,
    })

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleFeedback(MESSAGE_ID, 'good')
    })
    await waitFor(() => expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(true))

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'bad')
    })

    expect(feedbackCalls(fetchSpy)).toHaveLength(1)

    await act(async () => {
      release(new Response(null, { status: 204 }))
      await pending
    })
  })

  it('threadId が未確定のときは何もしない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    const { result } = renderHook(() => useMessageFeedback({ threadId: undefined }), {
      wrapper: Wrapper,
    })

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'good')
    })

    expect(feedbackCalls(fetchSpy)).toHaveLength(0)
  })

  it('スレッドが切り替わるとエラー表示を 1 描画も持ち越さない', async () => {
    seedThread()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(errorResponse())
    vi.spyOn(console, 'error').mockImplementation(() => {})

    // feedbackError の最終値だけの検証は前スレッドのエラーの一時混入を見逃すため採らない
    const committed: (string | null)[] = []
    const { result, rerender } = renderHook(
      ({ threadId }: { threadId: string }) => {
        const hook = useMessageFeedback({ threadId })
        useLayoutEffect(() => {
          committed.push(hook.feedbackError)
        })
        return hook
      },
      { wrapper: Wrapper, initialProps: { threadId: THREAD_ID } }
    )

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'good')
    })
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))

    const before = committed.length
    rerender({ threadId: 'thread-2' })

    expect(committed.slice(before)).toEqual([null])
  })

  it('切替前の保存が後から失敗しても新しいスレッドへエラーを出さない', async () => {
    seedThread()
    let release: (value: Response) => void = () => {}
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((resolve) => {
        release = resolve
      })
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result, rerender } = renderHook(
      ({ threadId }: { threadId: string }) => useMessageFeedback({ threadId }),
      { wrapper: Wrapper, initialProps: { threadId: THREAD_ID } }
    )

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleFeedback(MESSAGE_ID, 'good')
    })
    await waitFor(() => expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(true))

    rerender({ threadId: 'thread-2' })
    expect(result.current.pendingFeedbackMessageIds).toEqual(new Set())
    await act(async () => {
      release(errorResponse())
      await pending
    })

    expect(result.current.feedbackError).toBeNull()
    expect(storedFeedback()).toBeNull()
  })

  it('切替後の保存エラーを切替前の遅い失敗で消さない', async () => {
    seedThread()
    useChatStore
      .getState()
      .setMessages('thread-2', [
        { id: MESSAGE_ID, role: 'assistant', content: '回答2', timestamp: 2000, feedback: null },
      ])
    const releases: Array<(value: Response) => void> = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          releases.push(resolve)
        })
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result, rerender } = renderHook(
      ({ threadId }: { threadId: string }) => useMessageFeedback({ threadId }),
      { wrapper: Wrapper, initialProps: { threadId: THREAD_ID } }
    )

    let pendingBeforeSwitch: Promise<void> = Promise.resolve()
    act(() => {
      pendingBeforeSwitch = result.current.handleFeedback(MESSAGE_ID, 'good')
    })
    await waitFor(() => expect(releases).toHaveLength(1))

    rerender({ threadId: 'thread-2' })
    let pendingAfterSwitch: Promise<void> = Promise.resolve()
    act(() => {
      pendingAfterSwitch = result.current.handleFeedback(MESSAGE_ID, 'bad')
    })
    await waitFor(() => expect(releases).toHaveLength(2))

    await act(async () => {
      releases[1](errorResponse())
      await pendingAfterSwitch
    })
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))

    await act(async () => {
      releases[0](errorResponse())
      await pendingBeforeSwitch
    })
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))
  })

  it('保存中に別スレッドを往復しても同じメッセージへの再操作を拒否する', async () => {
    seedThread()
    let release: (value: Response) => void = () => {}
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((resolve) => {
        release = resolve
      })
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const { result, rerender } = renderHook(
      ({ threadId }: { threadId: string }) => useMessageFeedback({ threadId }),
      { wrapper: Wrapper, initialProps: { threadId: THREAD_ID } }
    )

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleFeedback(MESSAGE_ID, 'good')
    })
    await waitFor(() => expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(true))

    rerender({ threadId: 'thread-2' })
    rerender({ threadId: THREAD_ID })

    expect(result.current.pendingFeedbackMessageIds.has(MESSAGE_ID)).toBe(true)
    act(() => {
      void result.current.handleFeedback(MESSAGE_ID, 'bad')
    })
    expect(feedbackCalls(fetchSpy)).toHaveLength(1)

    await act(async () => {
      release(errorResponse())
      await pending
    })
    expect(storedFeedback()).toBeNull()
    expect(result.current.feedbackError).toBe(t('chat_feedback_save_error'))
  })

  it('ストア未投入のスレッドでは ensureStoreThread を呼んでから更新する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    const ensureStoreThread = vi.fn(() => seedThread())

    const { result } = renderHook(
      () => useMessageFeedback({ threadId: THREAD_ID, ensureStoreThread }),
      { wrapper: Wrapper }
    )

    await act(async () => {
      await result.current.handleFeedback(MESSAGE_ID, 'good')
    })

    expect(ensureStoreThread).toHaveBeenCalledTimes(1)
    expect(storedFeedback()).toBe('good')
  })
})
