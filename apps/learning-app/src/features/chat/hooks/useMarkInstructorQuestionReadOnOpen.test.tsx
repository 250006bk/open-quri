import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TestApiProvider } from '@/test/api-test-utils'
import { useMarkInstructorQuestionReadOnOpen } from './useMarkInstructorQuestionReadOnOpen'
import type { InstructorQuestionEntry } from '../stores/chatStore'

const READ_URL = '/v1/users/me/instructor-questions/iq-1/read'
const INBOX_QUERY_KEY = ['get', '/v1/users/me/instructor-questions']

function makeQuestion(overrides: Partial<InstructorQuestionEntry> = {}): InstructorQuestionEntry {
  return {
    id: 'iq-1',
    status: 'closed',
    questionText: '質問',
    answerText: '回答',
    askedAt: 1000,
    answeredAt: 2000,
    answerReadAt: null,
    ...overrides,
  }
}

let queryClient: QueryClient

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>{children}</TestApiProvider>
    </QueryClientProvider>
  )
}

function readCallCount(fetchSpy: ReturnType<typeof vi.spyOn>): number {
  return fetchSpy.mock.calls.filter((call) => {
    const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
    return url.includes(READ_URL)
  }).length
}

/** マイクロタスク（POST の .then）を確実に流す */
async function flush() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('useMarkInstructorQuestionReadOnOpen', () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('回答済み・未読の質問を開くと既読化 POST し、成功でインボックスを invalidate する', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    renderHook(() => useMarkInstructorQuestionReadOnOpen(makeQuestion()), { wrapper: Wrapper })

    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: INBOX_QUERY_KEY }))
  })

  it('同じ question ID では再レンダーしても重複 POST しない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    const { rerender } = renderHook(
      ({ question }: { question: InstructorQuestionEntry | null }) =>
        useMarkInstructorQuestionReadOnOpen(question),
      { wrapper: Wrapper, initialProps: { question: makeQuestion() } }
    )

    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))

    // 同じ id・未読のまま新しいオブジェクトで再レンダー（effect の依存は変わる）
    rerender({ question: makeQuestion() })
    await flush()

    expect(readCallCount(fetchSpy)).toBe(1)
  })

  it('POST が error を返すと readPostedRef から解除し、再試行できる', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const { rerender } = renderHook(
      ({ question }: { question: InstructorQuestionEntry | null }) =>
        useMarkInstructorQuestionReadOnOpen(question),
      { wrapper: Wrapper, initialProps: { question: makeQuestion() } }
    )

    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))
    // 失敗の後始末（ref 解除）を流してから再レンダー
    await flush()

    rerender({ question: makeQuestion() })
    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(2))
  })

  it('POST が reject（ネットワークエラー）した場合も ref を解除し、再試行できる', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const { rerender } = renderHook(
      ({ question }: { question: InstructorQuestionEntry | null }) =>
        useMarkInstructorQuestionReadOnOpen(question),
      { wrapper: Wrapper, initialProps: { question: makeQuestion() } }
    )

    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(1))
    // catch の後始末（ref 解除）を流してから再レンダー
    await flush()

    rerender({ question: makeQuestion() })
    await waitFor(() => expect(readCallCount(fetchSpy)).toBe(2))
  })

  it('detailQuestion が null のときは POST しない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    renderHook(() => useMarkInstructorQuestionReadOnOpen(null), { wrapper: Wrapper })
    await flush()

    expect(readCallCount(fetchSpy)).toBe(0)
  })

  it('未回答（open）のときは POST しない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    renderHook(
      () =>
        useMarkInstructorQuestionReadOnOpen(
          makeQuestion({ status: 'open', answerText: null, answeredAt: null })
        ),
      { wrapper: Wrapper }
    )
    await flush()

    expect(readCallCount(fetchSpy)).toBe(0)
  })

  it('既読済み（answerReadAt あり）のときは POST しない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    renderHook(() => useMarkInstructorQuestionReadOnOpen(makeQuestion({ answerReadAt: 5000 })), {
      wrapper: Wrapper,
    })
    await flush()

    expect(readCallCount(fetchSpy)).toBe(0)
  })
})
