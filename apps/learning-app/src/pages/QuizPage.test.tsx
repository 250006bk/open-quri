import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import QuizPage from './QuizPage'
import QuizEnabledGuard from '@/app/QuizEnabledGuard'
import { TestApiProvider } from '@/test/api-test-utils'
import { useQuizStore } from '@/features/quiz'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
    },
  }
})

vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

const mockCourse = {
  slug: 'llm-2026s',
  title: 'LLM講座 2026 Spring',
  start_date: '2026-04-01',
  instructor_question_enabled: false,
  quiz_disabled: false,
  instructor_question_window_days: null,
}

const mockLecture = {
  title: '第2回 Transformer アーキテクチャ',
  is_quiz_available: true,
}

const mockQuestions = [
  {
    id: 'q-1',
    question_text: '問題1のテキスト',
    question_type: 'yes_no',
    topics: [{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }],
  },
  {
    id: 'q-2',
    question_text: '問題2のテキスト',
    question_type: 'yes_no',
    topics: [{ slug: 'topic-b', names: [{ locale: 'ja', name: 'トピックB' }] }],
  },
  {
    id: 'q-3',
    question_text: '問題3のテキスト',
    question_type: 'yes_no',
    topics: [{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }],
  },
]

function mockResponse(data: unknown, status = 200) {
  return {
    data: status < 400 ? data : undefined,
    error: status >= 400 ? { ...(data as Record<string, unknown>), status } : undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

function setupMocks(options?: {
  courseResponse?: unknown
  courseStatus?: number
  lectureResponse?: unknown
  lectureStatus?: number
  questionsResponse?: unknown
  questionsStatus?: number
}) {
  const {
    courseResponse = mockCourse,
    courseStatus = 200,
    lectureResponse = mockLecture,
    lectureStatus = 200,
    questionsResponse = mockQuestions,
    questionsStatus = 200,
  } = options ?? {}

  mockApiGet.mockImplementation((url: string) => {
    if (url === '/v1/courses/{course_slug}') {
      return Promise.resolve(mockResponse(courseResponse, courseStatus))
    }
    if (url.includes('/quiz/questions')) {
      return Promise.resolve(mockResponse(questionsResponse, questionsStatus))
    }
    // 講義詳細
    return Promise.resolve(mockResponse(lectureResponse, lectureStatus))
  })
}

function renderQuizPage(courseSlug = 'llm-2026s', lectureSlug = 'lecture-01') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  useQuizStore.setState({
    currentIndex: 0,
    answers: new Map(),
    questionStartTime: null,
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/courses/${courseSlug}/lectures/${lectureSlug}/quiz`]}>
          <Routes>
            {/* 実ルーティングと同じく QuizEnabledGuard 配下にマウントする */}
            <Route element={<QuizEnabledGuard />}>
              <Route
                path="/courses/:courseSlug/lectures/:lectureSlug/quiz"
                element={<QuizPage />}
              />
            </Route>
            <Route
              path="/courses/:courseSlug/lectures/:lectureSlug"
              element={<div data-testid="lecture-page">lecture page</div>}
            />
            <Route
              path="/courses/:courseSlug"
              element={<div data-testid="course-page">course page</div>}
            />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('QuizPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
  })

  describe('開始画面', () => {
    it('問題が読み込まれると開始画面を表示する', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: '理解度チェック' })).toBeInTheDocument()
        expect(screen.getByText('第2回 Transformer アーキテクチャ')).toBeInTheDocument()
        expect(screen.getByText(/全3問/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })
    })

    it('読み込み中は「読み込み中...」を表示する', () => {
      mockApiGet.mockImplementation(() => new Promise(() => {}))

      renderQuizPage()

      expect(screen.getByText('読み込み中…')).toBeInTheDocument()
    })

    it('「前の問題には戻れません」ルールを表示する', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByText('前の問題には戻れません')).toBeInTheDocument()
      })
    })

    it('コースの quiz_disabled が true のとき開始画面を表示せず講義画面へリダイレクトする', async () => {
      setupMocks({ courseResponse: { ...mockCourse, quiz_disabled: true } })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByTestId('lecture-page')).toBeInTheDocument()
      })
      expect(screen.queryByRole('heading', { name: '理解度チェック' })).not.toBeInTheDocument()
    })
  })

  describe('回答フロー', () => {
    it('「テストを開始」を押すと1問目が表示される', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))

      expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
    })

    it('QuizPage が API の question locale を回答カードまで引き継ぐ', async () => {
      const questionText = 'https://example.com سؤال بالعربية'
      setupMocks({
        questionsResponse: [{ ...mockQuestions[0], question_text: questionText, locale: 'ar' }],
      })

      renderQuizPage()
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })
      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))

      expect(screen.getByText(questionText)).toHaveAttribute('lang', 'ar')
      expect(screen.getByText(questionText)).toHaveAttribute('dir', 'rtl')
    })

    it('全問回答すると送信フェーズに遷移する', async () => {
      setupMocks({ questionsResponse: [mockQuestions[0]] })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      await waitFor(() => {
        expect(screen.getByText('採点中...')).toBeInTheDocument()
      })
    })
  })

  describe('中断フロー', () => {
    it('開始画面で「戻る」を押すと講義詳細画面に遷移する', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: '戻る' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: '戻る' }))

      await waitFor(() => {
        expect(screen.getByTestId('lecture-page')).toBeInTheDocument()
      })
    })

    it('開始画面で×ボタンを押すと講義詳細画面に遷移する', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: '閉じる' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: '閉じる' }))

      await waitFor(() => {
        expect(screen.getByTestId('lecture-page')).toBeInTheDocument()
      })
    })

    it('回答中に×ボタンを押すと中断確認ダイアログが表示される', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))

      // ×ボタンを押す
      fireEvent.click(screen.getByRole('button', { name: '閉じる' }))

      await waitFor(() => {
        expect(screen.getByText('中断しますか？')).toBeInTheDocument()
        expect(screen.getByText('回答データは保存されません')).toBeInTheDocument()
      })
    })

    it('中断確認ダイアログで「中断」を選択すると講義詳細画面に遷移する', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByRole('button', { name: '閉じる' }))

      await waitFor(() => {
        expect(screen.getByText('中断しますか？')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: '中断' }))

      await waitFor(() => {
        expect(screen.getByTestId('lecture-page')).toBeInTheDocument()
      })
    })

    it('中断確認ダイアログで「続ける」を選択すると問題に戻る', async () => {
      setupMocks()

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByRole('button', { name: '閉じる' }))

      await waitFor(() => {
        expect(screen.getByText('中断しますか？')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: '続ける' }))

      await waitFor(() => {
        expect(screen.queryByText('中断しますか？')).not.toBeInTheDocument()
      })

      expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
    })
  })

  describe('送信フロー', () => {
    const mockSessionResult = {
      session_id: 'session-1',
      score: 1,
      total_questions: 1,
      total_elapsed_ms: 3000,
      answers: [
        {
          question_id: 'q-1',
          question_text: '問題1のテキスト',
          question_type: 'yes_no',
          is_skipped: false,
          is_correct: true,
          answer: 'yes',
          correct_answer: 'yes',
          elapsed_ms: 3000,
          topics: [{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }],
        },
      ],
      topic_scores: [
        {
          topic_slug: 'topic-a',
          names: [{ locale: 'ja', name: 'トピックA' }],
          correct_count: 1,
          total_count: 1,
        },
      ],
    }

    /** POST のみインターセプトする fetch モックを生成する */
    function createFetchMock(postHandler: () => Promise<Response>) {
      return vi.fn((input: RequestInfo | URL) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        if (url.includes('/quiz/sessions')) return postHandler()
        return globalThis.fetch(input)
      })
    }

    /** 開始→回答→送信まで進めるヘルパー */
    async function answerAllAndSubmit(postHandler: () => Promise<Response>) {
      setupMocks({ questionsResponse: [mockQuestions[0]] })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      const fetchMock = createFetchMock(postHandler)
      vi.spyOn(globalThis, 'fetch').mockImplementation(fetchMock)

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))
    }

    it('送信成功後に結果画面を表示する', async () => {
      await answerAllAndSubmit(() =>
        Promise.resolve(new Response(JSON.stringify(mockSessionResult), { status: 201 }))
      )

      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })

      vi.restoreAllMocks()
    })

    it('送信成功後「もう一度チェックする」で開始画面に戻る', async () => {
      await answerAllAndSubmit(() =>
        Promise.resolve(new Response(JSON.stringify(mockSessionResult), { status: 201 }))
      )

      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })

      vi.restoreAllMocks()

      // 再テスト用に GET モックを再設定
      setupMocks({ questionsResponse: [mockQuestions[0]] })

      fireEvent.click(screen.getAllByRole('button', { name: 'もう一度チェックする' })[0])

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })
    })

    it('送信 404 エラーで「講義一覧へ」ボタンを表示する', async () => {
      await answerAllAndSubmit(() =>
        Promise.resolve(new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 }))
      )

      await waitFor(() => {
        expect(screen.getByText('講義が見つかりません')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '講義一覧へ' })).toBeInTheDocument()
      })

      vi.restoreAllMocks()
    })

    it('送信 422 エラーで「講義に戻る」ボタンを表示する', async () => {
      await answerAllAndSubmit(() =>
        Promise.resolve(
          new Response(JSON.stringify({ detail: 'Validation error' }), { status: 422 })
        )
      )

      await waitFor(() => {
        expect(
          screen.getByText('回答データに問題があります。再読み込みしてお試しください。')
        ).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '講義に戻る' })).toBeInTheDocument()
      })

      vi.restoreAllMocks()
    })

    it('送信 403 かつ error_code quiz_disabled のとき再送信を促さず「講義に戻る」ボタンを表示する', async () => {
      // 受験中にコースの理解度チェックが無効化された場合。再送信しても成功しない
      await answerAllAndSubmit(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              detail: 'Quiz is disabled for this course',
              error_code: 'quiz_disabled',
            }),
            { status: 403 }
          )
        )
      )

      await waitFor(() => {
        expect(
          screen.getByText(
            'このコースでは理解度チェックを受けられなくなりました。講義に戻ってください。'
          )
        ).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '講義に戻る' })).toBeInTheDocument()
      })
      expect(screen.queryByRole('button', { name: '再送信' })).not.toBeInTheDocument()

      vi.restoreAllMocks()
    })

    it('送信 403 でも error_code がなければ理解度チェック無効の文言を出さない', async () => {
      // コース未所属など quiz 無効化以外の 403。無効化の文言を出すと誤った案内になる
      await answerAllAndSubmit(() =>
        Promise.resolve(
          new Response(JSON.stringify({ detail: 'Forbidden' }), {
            status: 403,
          })
        )
      )

      await waitFor(() => {
        expect(
          screen.getByText('送信できませんでした。再送信をお試しください。')
        ).toBeInTheDocument()
      })
      expect(
        screen.queryByText(
          'このコースでは理解度チェックを受けられなくなりました。講義に戻ってください。'
        )
      ).not.toBeInTheDocument()

      vi.restoreAllMocks()
    })

    it('送信ネットワークエラーで「再送信」ボタンを表示する', async () => {
      await answerAllAndSubmit(() => Promise.reject(new Error('Network error')))

      await waitFor(() => {
        expect(
          screen.getByText('通信エラーが発生しました。回答データは残っているので再送信できます。')
        ).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '再送信' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'やめる' })).toBeInTheDocument()
      })

      vi.restoreAllMocks()
    })
  })

  describe('エラーハンドリング', () => {
    it('422 エラーのとき「問題数が不足しています」を表示する', async () => {
      setupMocks({
        questionsResponse: {
          detail: 'At least 10 published questions are required, but only 5 found',
        },
        questionsStatus: 422,
      })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByText('問題数が不足しています')).toBeInTheDocument()
      })
    })

    it('404 エラーのとき「講義が見つかりません」を表示する', async () => {
      setupMocks({
        questionsResponse: { detail: "Lecture 'lecture-01' not found" },
        questionsStatus: 404,
      })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByText('講義が見つかりません')).toBeInTheDocument()
      })
    })

    it('404 エラーのとき講義一覧へ戻るリンクを表示する', async () => {
      setupMocks({
        questionsResponse: { detail: "Lecture 'lecture-01' not found" },
        questionsStatus: 404,
      })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByText('講義一覧へ戻る')).toBeInTheDocument()
      })
    })

    it('講義詳細APIが404を返すとき「講義が見つかりません」を表示する', async () => {
      setupMocks({
        lectureResponse: { detail: "Lecture 'lecture-01' not found" },
        lectureStatus: 404,
      })

      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByText('講義が見つかりません')).toBeInTheDocument()
        expect(screen.getByText('講義一覧へ戻る')).toBeInTheDocument()
      })
    })
  })

  describe('アナリティクス: quiz イベント', () => {
    it('開始ボタンを押すと quiz_start イベントを送信する', async () => {
      setupMocks()
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))

      const startCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_start')
      expect(startCall).toBeDefined()
      const [, params] = startCall as [string, Record<string, unknown>]
      expect(params.screen_name).toBe('quiz_start')
      expect(typeof params.quiz_session_correlation_id).toBe('string')
      expect(params.quiz_session_correlation_id).not.toBe('')
      expect(params.course_slug).toBe('llm-2026s')
      expect(params.lecture_slug).toBe('lecture-01')
    })

    it('回答確定で quiz_answer イベントを answer_status="answered" で送信する', async () => {
      setupMocks({ questionsResponse: [mockQuestions[0]] })
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      await waitFor(() => {
        const answerCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_answer')
        expect(answerCall).toBeDefined()
      })

      const answerCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_answer')!
      const [, params] = answerCall as [string, Record<string, unknown>]
      expect(params.screen_name).toBe('quiz_answering')
      expect(params.answer_status).toBe('answered')
      expect(params.selected_choice).toBe('yes')
      expect(typeof params.quiz_session_correlation_id).toBe('string')
      expect(params.question_id).toBe('q-1')
      expect(params.question_index).toBe(0)
      expect(params.course_slug).toBe('llm-2026s')
      expect(params.lecture_slug).toBe('lecture-01')
    })

    it('スキップで quiz_answer イベントを answer_status="skipped" で送信する', async () => {
      setupMocks({ questionsResponse: [mockQuestions[0]] })
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByRole('button', { name: 'スキップ' }))

      const answerCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_answer')
      expect(answerCall).toBeDefined()
      const [, params] = answerCall as [string, Record<string, unknown>]
      expect(params.answer_status).toBe('skipped')
      expect(params.selected_choice).toBeUndefined()
    })

    it('選択肢クリックだけでは quiz_answer を送信しない', async () => {
      setupMocks({ questionsResponse: [mockQuestions[0]] })
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      // 選択肢をクリックするが回答ボタンは押さない
      fireEvent.click(screen.getByText('はい'))

      const answerCalls = mockTrackEvent.mock.calls.filter(([name]) => name === 'quiz_answer')
      expect(answerCalls).toHaveLength(0)
    })

    it('提出成功後に quiz_submit イベントを送信する', async () => {
      const mockSessionResult = {
        session_id: 'session-1',
        score: 1,
        total_questions: 1,
        total_elapsed_ms: 3000,
        answers: [
          {
            question_id: 'q-1',
            question_text: '問題1のテキスト',
            question_type: 'yes_no',
            is_skipped: false,
            is_correct: true,
            answer: 'yes',
            correct_answer: 'yes',
            elapsed_ms: 3000,
            topics: [],
          },
        ],
        topic_scores: [],
      }

      setupMocks({ questionsResponse: [mockQuestions[0]] })
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      const fetchMock = vi.fn((input: RequestInfo | URL) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        if (url.includes('/quiz/sessions'))
          return Promise.resolve(new Response(JSON.stringify(mockSessionResult), { status: 201 }))
        return globalThis.fetch(input)
      })
      vi.spyOn(globalThis, 'fetch').mockImplementation(fetchMock)

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })

      const submitCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_submit')
      expect(submitCall).toBeDefined()
      const [, params] = submitCall as [string, Record<string, unknown>]
      expect(params.screen_name).toBe('quiz_answering')
      expect(typeof params.quiz_session_correlation_id).toBe('string')
      expect(params.course_slug).toBe('llm-2026s')
      expect(params.lecture_slug).toBe('lecture-01')
      expect(params.question_count).toBe(1)
      expect(params.answered_count).toBe(1)
      // スコア・正誤情報は含まれない
      expect(Object.keys(params)).not.toContain('score')
      expect(Object.keys(params)).not.toContain('is_correct')

      vi.restoreAllMocks()
    })

    it('quiz_start と quiz_answer が同じ quiz_session_correlation_id を共有する', async () => {
      setupMocks({ questionsResponse: [mockQuestions[0]] })
      renderQuizPage()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'チェックを開始' })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: 'チェックを開始' }))
      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      await waitFor(() => {
        expect(mockTrackEvent.mock.calls.some(([name]) => name === 'quiz_answer')).toBe(true)
      })

      const startCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_start')!
      const answerCall = mockTrackEvent.mock.calls.find(([name]) => name === 'quiz_answer')!
      const startId = (startCall[1] as Record<string, unknown>).quiz_session_correlation_id
      const answerId = (answerCall[1] as Record<string, unknown>).quiz_session_correlation_id
      expect(startId).toBe(answerId)
    })
  })
})
