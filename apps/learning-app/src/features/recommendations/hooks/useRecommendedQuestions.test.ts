import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'

import { TestApiProvider } from '@/test/api-test-utils'
import { useLocaleStore } from '@/stores/localeStore'
import { useRecommendedQuestions } from './useRecommendedQuestions'

const initialLocale = useLocaleStore.getState().locale

// --- モック ---

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
    },
  }
})

// --- ヘルパー ---

function mockOk(data: unknown) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status: 200, headers: { 'Content-Length': '1' } }),
  }
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(TestApiProvider, null, children)
    )
  }
}

// --- テスト ---

describe('useRecommendedQuestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // 推薦フラグ有効時の挙動を検証する（既定は無効なので明示的に有効化する）。
    vi.stubEnv('VITE_RECOMMENDATIONS_ENABLED', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    useLocaleStore.setState({ locale: initialLocale })
  })

  it('推薦フラグが無効（既定）の場合、API を呼ばず questions は空になる', async () => {
    vi.stubEnv('VITE_RECOMMENDATIONS_ENABLED', '')

    const { result } = renderHook(() => useRecommendedQuestions({ courseSlug: 'intro-ml' }), {
      wrapper: createWrapper(),
    })

    expect(result.current.questions).toEqual([])
    expect(result.current.isLoading).toBe(false)

    // 念のため非同期の発火機会を与えても呼ばれないことを確認する。
    await Promise.resolve()
    expect(mockApiGet).not.toHaveBeenCalled()
  })

  it('辞書の無い locale の viewer は names の並び順に依らず en 名称で質問を組み立てる', async () => {
    useLocaleStore.setState({ locale: 'fr' })
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([
            {
              slug: 'probability',
              names: [
                { locale: 'ja', name: '確率論' },
                { locale: 'en', name: 'Probability' },
              ],
            },
          ])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    const { result } = renderHook(() => useRecommendedQuestions(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.questions).toHaveLength(1)
    })
    expect(result.current.questions[0]).toContain('Probability')
    expect(result.current.questions[0]).not.toContain('確率論')
  })

  it('スコープ未指定の場合、クエリパラメータなしで API を呼ぶ', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    const { result } = renderHook(() => useRecommendedQuestions(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    // params.query がない or 空であることを確認
    const callArgs = mockApiGet.mock.calls.find(
      ([url]: [string]) => url === '/v1/users/me/recommended-topics'
    )
    const callOptions = callArgs?.[1]
    expect(callOptions?.params?.query).toBeUndefined()
  })

  it('courseSlug を指定した場合、course_slug クエリパラメータが送られる', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    const { result } = renderHook(() => useRecommendedQuestions({ courseSlug: 'intro-ml' }), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    const callArgs = mockApiGet.mock.calls.find(
      ([url]: [string]) => url === '/v1/users/me/recommended-topics'
    )
    const callOptions = callArgs?.[1]
    expect(callOptions?.params?.query?.course_slug).toBe('intro-ml')
    expect(callOptions?.params?.query?.lecture_slug).toBeUndefined()
  })

  it('courseSlug と lectureSlug の両方を指定した場合、両方のクエリパラメータが送られる', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([{ slug: 'topic-b', names: [{ locale: 'ja', name: 'トピックB' }] }])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    const { result } = renderHook(
      () => useRecommendedQuestions({ courseSlug: 'intro-ml', lectureSlug: 'lecture-01' }),
      { wrapper: createWrapper() }
    )

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    const callArgs = mockApiGet.mock.calls.find(
      ([url]: [string]) => url === '/v1/users/me/recommended-topics'
    )
    const callOptions = callArgs?.[1]
    expect(callOptions?.params?.query?.course_slug).toBe('intro-ml')
    expect(callOptions?.params?.query?.lecture_slug).toBe('lecture-01')
  })

  it('lectureSlug のみ指定した場合（courseSlug なし）、lecture_slug クエリパラメータは送られない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([{ slug: 'topic-c', names: [{ locale: 'ja', name: 'トピックC' }] }])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    const { result } = renderHook(() => useRecommendedQuestions({ lectureSlug: 'lecture-01' }), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    const callArgs = mockApiGet.mock.calls.find(
      ([url]: [string]) => url === '/v1/users/me/recommended-topics'
    )
    const callOptions = callArgs?.[1]
    // courseSlug がないので両方なし
    expect(callOptions?.params?.query?.course_slug).toBeUndefined()
    expect(callOptions?.params?.query?.lecture_slug).toBeUndefined()
  })
})
