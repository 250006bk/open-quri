import { useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { useQueryClient } from '@tanstack/react-query'
import { useApi, useClient } from '@/lib/api-context'
import { isApiError } from '@/lib/api'
import { useQuizStore } from '@/features/quiz'
import type { AnswerRecord, QuizQuestionItem } from '@/features/quiz'
import { QuizScreen } from '@/components/screen/quiz/quiz-screen'
import type { QuizView } from '@/components/screen/quiz/quiz-screen'
import ErrorFallback from '@/components/ErrorFallback'
import type { components } from '@quri/contracts/types'
import { useTranslation } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'

type QuizSessionResponse = components['schemas']['QuizSessionResponse']
type QuizAnswerInput = components['schemas']['QuizAnswerInput']

type QuizPhase = 'start' | 'answering' | 'submitting' | 'result'

interface QuizContentProps {
  courseSlug: string
  lectureSlug: string
}

function QuizContent({ courseSlug, lectureSlug }: QuizContentProps) {
  const t = useTranslation()
  const navigate = useNavigate()
  const $api = useApi()
  const client = useClient()
  const queryClient = useQueryClient()
  const [phase, setPhase] = useState<QuizPhase>('start')
  const [abortDialogOpen, setAbortDialogOpen] = useState(false)
  const [sessionResult, setSessionResult] = useState<QuizSessionResponse | null>(null)
  const [submitError, setSubmitError] = useState<{
    type: 'validation' | 'not_found' | 'network' | 'disabled'
    message: string
  } | null>(null)
  const {
    currentIndex,
    answers,
    questionStartTime,
    startQuestion,
    recordAnswer,
    skipQuestion,
    nextQuestion,
    reset,
  } = useQuizStore()

  // quiz_session_correlation_id: 受験開始時に発行し reset まで保持する。
  // useRef の初期値は毎レンダー評価されるため lazy 初期化で randomUUID 呼び出しを 1 回に抑える。
  const quizSessionCorrelationIdRef = useRef<string | null>(null)
  const resetQuizSessionCorrelationId = () => {
    quizSessionCorrelationIdRef.current = crypto.randomUUID()
  }
  const getQuizSessionCorrelationId = (): string => {
    if (quizSessionCorrelationIdRef.current === null) {
      resetQuizSessionCorrelationId()
    }
    return quizSessionCorrelationIdRef.current as string
  }

  // 講義詳細（キャッシュヒット: LecturePage で取得済み）
  const {
    data: lecture,
    error: lectureError,
    refetch: refetchLecture,
  } = $api.useQuery('get', '/v1/courses/{course_slug}/lectures/{lecture_slug}', {
    params: { path: { course_slug: courseSlug, lecture_slug: lectureSlug } },
  })

  const {
    data: questions,
    error: questionsError,
    refetch,
  } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/questions',
    {
      params: {
        path: { course_slug: courseSlug, lecture_slug: lectureSlug },
      },
    },
    {
      staleTime: Infinity,
      gcTime: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }
  )

  const quizQuestions: QuizQuestionItem[] = useMemo(
    () =>
      (questions ?? []).map((q) => ({
        id: q.id,
        question_text: q.question_text,
        locale: q.locale,
        question_type: q.question_type,
        topics: q.topics,
      })),
    [questions]
  )

  const answeredQuestionIds = useMemo(() => Array.from(answers.keys()), [answers])

  const lecturePageUrl = `/courses/${courseSlug}/lectures/${lectureSlug}`
  const coursePageUrl = `/courses/${courseSlug}`

  // --- 送信ロジック ---

  const pendingAnswersRef = useRef<AnswerRecord[]>([])
  const isSubmitting = useRef(false)

  const handleSubmit = async (answerRecords: AnswerRecord[]) => {
    if (isSubmitting.current) return
    isSubmitting.current = true
    setPhase('submitting')
    setSubmitError(null)

    const quizAnswers: QuizAnswerInput[] = answerRecords.map((a) => ({
      question_id: a.questionId,
      elapsed_ms: a.elapsedMs,
      ...(a.answer != null ? { answer: a.answer } : {}),
    }))

    try {
      const {
        data,
        error: apiError,
        response,
      } = await client.POST('/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/sessions', {
        params: {
          path: { course_slug: courseSlug, lecture_slug: lectureSlug },
        },
        body: { answers: quizAnswers },
      })

      if (apiError || !response?.ok) {
        if (response?.status === 404) {
          setSubmitError({
            type: 'not_found',
            message: t('quiz_submit_error_not_found_message'),
          })
        } else if (response?.status === 422) {
          setSubmitError({
            type: 'validation',
            message: t('quiz_submit_error_validation_message'),
          })
        } else if (response?.status === 403 && apiError?.error_code === 'quiz_disabled') {
          // 受験中にコースの理解度チェックが無効化されると、送信が error_code: quiz_disabled の
          // 403 になる。再送信しても成功しないため、既定の「再送信をお試しください」ではなく
          // 専用の文言を出す。403 にはコース未所属も含まれるため status だけでは判別しない。
          setSubmitError({
            type: 'disabled',
            message: t('quiz_submit_error_disabled_message'),
          })
        } else {
          setSubmitError({
            type: 'network',
            message: t('quiz_submit_error_send_failed'),
          })
        }
        return
      }

      if (!data) {
        setSubmitError({
          type: 'validation',
          message: t('quiz_submit_error_data_message'),
        })
        return
      }

      // quiz_submit: 提出成功時のみ送信
      const answeredCount = answerRecords.filter((a) => a.answer != null).length
      trackEvent('quiz_submit', {
        screen_name: 'quiz_answering',
        quiz_session_correlation_id: getQuizSessionCorrelationId(),
        course_slug: courseSlug,
        lecture_slug: lectureSlug,
        question_count: answerRecords.length,
        answered_count: answeredCount,
      })
      reset()
      resetQuizSessionCorrelationId()
      setSessionResult(data)
      setPhase('result')
    } catch {
      setSubmitError({
        type: 'network',
        message: t('quiz_submit_error_network_message'),
      })
    } finally {
      isSubmitting.current = false
    }
  }

  const handleRetry = () => {
    reset()
    resetQuizSessionCorrelationId()
    setSessionResult(null)
    pendingAnswersRef.current = []
    setSubmitError(null)
    queryClient.removeQueries({
      queryKey: ['get', '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/questions'],
    })
    setPhase('start')
  }

  const handleBackToLecture = () => {
    reset()
    navigate(lecturePageUrl)
  }

  // --- view state の組み立て（error → loading → phase の優先順序） ---

  let view: QuizView
  let onClose: () => void

  const error = lectureError || questionsError

  if (error) {
    const status = isApiError(error) ? error.status : undefined

    if (status === 422) {
      view = { kind: 'insufficientQuestions', onBack: () => navigate(lecturePageUrl) }
      onClose = () => navigate(lecturePageUrl)
    } else if (status === 404) {
      view = { kind: 'notFound', onBack: () => navigate(coursePageUrl) }
      onClose = () => navigate(coursePageUrl)
    } else {
      view = {
        kind: 'unexpectedError',
        message: isApiError(error) ? error.detail : 'Unknown error',
        onRetry: () => {
          refetchLecture()
          refetch()
        },
      }
      onClose = () => navigate(lecturePageUrl)
    }
  } else if (!lecture || !questions) {
    view = { kind: 'loading' }
    onClose = () => navigate(lecturePageUrl)
  } else if (phase === 'result' && sessionResult) {
    view = {
      kind: 'result',
      result: sessionResult,
      onRetry: handleRetry,
      onBack: handleBackToLecture,
    }
    onClose = () => navigate(lecturePageUrl)
  } else if (phase === 'submitting' && submitError) {
    view = {
      kind: 'submitError',
      errorType: submitError.type,
      message: submitError.message,
      onRetry:
        submitError.type === 'network'
          ? () => void handleSubmit(pendingAnswersRef.current)
          : undefined,
      onNavigate: submitError.type === 'not_found' ? () => navigate(coursePageUrl) : undefined,
      onClose: handleBackToLecture,
    }
    onClose = () => {} // 送信エラー中は×ボタン無効
  } else if (phase === 'submitting') {
    view = { kind: 'submitting' }
    onClose = () => {} // 送信中は×ボタン無効
  } else if (phase === 'answering') {
    view = {
      kind: 'answering',
      questions: quizQuestions,
      currentIndex,
      questionStartTime,
      answeredQuestionIds,
      onRecordAnswer: (questionId: string, answer: 'yes' | 'no') => {
        const elapsed = questionStartTime != null ? Date.now() - questionStartTime : 0
        recordAnswer(questionId, answer)
        trackEvent('quiz_answer', {
          screen_name: 'quiz_answering',
          quiz_session_correlation_id: getQuizSessionCorrelationId(),
          course_slug: courseSlug,
          lecture_slug: lectureSlug,
          question_id: questionId,
          question_index: currentIndex,
          question_elapsed_ms: elapsed,
          answer_status: 'answered',
          selected_choice: answer,
        })
      },
      onSkipQuestion: (questionId: string) => {
        const elapsed = questionStartTime != null ? Date.now() - questionStartTime : 0
        skipQuestion(questionId)
        trackEvent('quiz_answer', {
          screen_name: 'quiz_answering',
          quiz_session_correlation_id: getQuizSessionCorrelationId(),
          course_slug: courseSlug,
          lecture_slug: lectureSlug,
          question_id: questionId,
          question_index: currentIndex,
          question_elapsed_ms: elapsed,
          answer_status: 'skipped',
        })
      },
      onNextQuestion: nextQuestion,
      onStartQuestion: startQuestion,
      onComplete: () => {
        const allAnswers = Array.from(useQuizStore.getState().answers.values())
        pendingAnswersRef.current = allAnswers
        void handleSubmit(allAnswers)
      },
      abortDialogOpen,
      onAbortConfirm: () => {
        setAbortDialogOpen(false)
        reset()
        navigate(lecturePageUrl)
      },
      onAbortCancel: () => setAbortDialogOpen(false),
    }
    onClose = () => setAbortDialogOpen(true)
  } else {
    // phase === 'start'
    view = {
      kind: 'start',
      lectureTitle: lecture.title,
      lectureTitleLocale: lecture.title_locale,
      questionCount: quizQuestions.length,
      onStart: () => {
        resetQuizSessionCorrelationId()
        reset()
        startQuestion()
        setPhase('answering')
        trackEvent('quiz_start', {
          screen_name: 'quiz_start',
          quiz_session_correlation_id: getQuizSessionCorrelationId(),
          course_slug: courseSlug,
          lecture_slug: lectureSlug,
        })
      },
      onBack: () => navigate(lecturePageUrl),
    }
    onClose = () => navigate(lecturePageUrl)
  }

  return <QuizScreen onClose={onClose} view={view} />
}

export default function QuizPage() {
  const { courseSlug, lectureSlug } = useParams<{
    courseSlug: string
    lectureSlug: string
  }>()

  if (!courseSlug || !lectureSlug) return null

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <QuizContent courseSlug={courseSlug} lectureSlug={lectureSlug} />
    </ErrorBoundary>
  )
}
