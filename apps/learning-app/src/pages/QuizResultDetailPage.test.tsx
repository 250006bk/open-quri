import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import QuizResultDetailPage from './QuizResultDetailPage'
import QuizEnabledGuard from '@/app/QuizEnabledGuard'
import { TestApiProvider } from '@/test/api-test-utils'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
    },
  }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data: status < 400 ? data : undefined,
    error: status >= 400 ? { ...(data as Record<string, unknown>), status } : undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

const mockCourse = {
  slug: 'llm-2026s',
  title: 'LLM講座 2026 Spring',
  start_date: '2026-04-01',
  instructor_question_enabled: false,
  quiz_disabled: false,
  instructor_question_window_days: null,
}

const mockSessionResult = {
  session_id: 'session-1',
  score: 7,
  total_questions: 10,
  total_elapsed_ms: 35000,
  topic_scores: [],
  answers: [],
}

function setupMocks(courseResponse: unknown = mockCourse) {
  mockApiGet.mockImplementation((url: string) => {
    if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(courseResponse))
    if (url === '/v1/quiz/my-sessions/{session_id}')
      return Promise.resolve(mockResponse(mockSessionResult))
    return Promise.resolve(mockResponse(null))
  })
}

function renderQuizResultDetailPage(
  courseSlug = 'llm-2026s',
  lectureSlug = 'lecture-01',
  sessionId = 'session-1'
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter
          initialEntries={[`/courses/${courseSlug}/lectures/${lectureSlug}/results/${sessionId}`]}
        >
          <Routes>
            {/* 実ルーティングと同じく QuizEnabledGuard 配下にマウントする */}
            <Route element={<QuizEnabledGuard />}>
              <Route
                path="/courses/:courseSlug/lectures/:lectureSlug/results/:sessionId"
                element={<QuizResultDetailPage />}
              />
            </Route>
            <Route
              path="/courses/:courseSlug/lectures/:lectureSlug"
              element={<div data-testid="lecture-page">lecture page</div>}
            />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('QuizResultDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('コースの quiz_disabled が false のとき受験結果を表示する', async () => {
    setupMocks()

    renderQuizResultDetailPage()

    await waitFor(() => {
      expect(screen.getByText('70%')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('lecture-page')).not.toBeInTheDocument()
  })

  it('コースの quiz_disabled が true のとき結果を表示せず講義画面へリダイレクトする', async () => {
    setupMocks({ ...mockCourse, quiz_disabled: true })

    renderQuizResultDetailPage()

    await waitFor(() => {
      expect(screen.getByTestId('lecture-page')).toBeInTheDocument()
    })
    expect(screen.queryByText('70%')).not.toBeInTheDocument()
  })
})
