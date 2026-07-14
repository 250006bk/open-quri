import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TestApiProvider } from '@/test/api-test-utils'
import { useInstructorQuestionAcceptance } from './useInstructorQuestionAcceptance'

// $api.useQuery は api.GET を経由するため、@/lib/api をモックして制御する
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

function mockOk(data: unknown) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status: 200, headers: { 'Content-Length': '1' } }),
  }
}

function makeLectureDetail(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'lec-01',
    title: '第1回',
    scheduled_at: '2026-04-08T10:00:00+09:00',
    topics: [],
    is_quiz_available: false,
    instructor_question_excluded: false,
    instructor_question_opens_at: null,
    instructor_question_closes_at: null,
    ...overrides,
  }
}

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(TestApiProvider, null, children)
    )
  }
}

const COURSE_SLUG = 'course-1'
const LECTURE_SLUG = 'lec-01'

describe('useInstructorQuestionAcceptance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lectureSlug が null のとき not_lecture_scope を返し、API を呼ばない', () => {
    const { result } = renderHook(
      () =>
        useInstructorQuestionAcceptance({
          courseSlug: COURSE_SLUG,
          lectureSlug: null,
          windowDays: null,
        }),
      { wrapper: createWrapper() }
    )

    expect(result.current).toBe('not_lecture_scope')
    expect(mockApiGet).not.toHaveBeenCalled()
  })

  it('データ取得前は loading を返す', () => {
    // 解決しない Promise でローディング状態を維持する
    mockApiGet.mockImplementation(() => new Promise(() => {}))

    const { result } = renderHook(
      () =>
        useInstructorQuestionAcceptance({
          courseSlug: COURSE_SLUG,
          lectureSlug: LECTURE_SLUG,
          windowDays: null,
        }),
      { wrapper: createWrapper() }
    )

    expect(result.current).toBe('loading')
  })

  it('instructor_question_excluded=true のとき excluded を返す', async () => {
    mockApiGet.mockResolvedValue(mockOk(makeLectureDetail({ instructor_question_excluded: true })))

    const { result } = renderHook(
      () =>
        useInstructorQuestionAcceptance({
          courseSlug: COURSE_SLUG,
          lectureSlug: LECTURE_SLUG,
          windowDays: null,
        }),
      { wrapper: createWrapper() }
    )

    await waitFor(() => expect(result.current).toBe('excluded'))
  })

  it('opens/closes が null かつ windowDays=null → 制限なし → within_window を返す', async () => {
    mockApiGet.mockResolvedValue(mockOk(makeLectureDetail()))

    const { result } = renderHook(
      () =>
        useInstructorQuestionAcceptance({
          courseSlug: COURSE_SLUG,
          lectureSlug: LECTURE_SLUG,
          windowDays: null,
        }),
      { wrapper: createWrapper() }
    )

    await waitFor(() => expect(result.current).toBe('within_window'))
  })

  it('closes_at が過去のとき outside_window を返す', async () => {
    mockApiGet.mockResolvedValue(
      mockOk(makeLectureDetail({ instructor_question_closes_at: '2020-01-08T10:00:00Z' }))
    )

    const { result } = renderHook(
      () =>
        useInstructorQuestionAcceptance({
          courseSlug: COURSE_SLUG,
          lectureSlug: LECTURE_SLUG,
          windowDays: null,
        }),
      { wrapper: createWrapper() }
    )

    await waitFor(() => expect(result.current).toBe('outside_window'))
  })
})
