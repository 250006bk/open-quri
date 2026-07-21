import { Suspense } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { ErrorBoundary } from 'react-error-boundary'
import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useApi } from '@/lib/api-context'
import { isApiError } from '@/lib/api'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import QuizResultScreen from '@/components/screen/quiz/quiz-result-screen'
import {
  QuizSessionNotFoundScreen,
  QuizSessionAccessDeniedScreen,
} from '@/components/screen/quiz/quiz-error-screen'
import ErrorFallback from '@/components/ErrorFallback'
import { t } from '@/i18n/messages'

interface QuizResultDetailContentProps {
  courseSlug: string
  lectureSlug: string
  sessionId: string
}

function QuizResultDetailContent({
  courseSlug,
  lectureSlug,
  sessionId,
}: QuizResultDetailContentProps) {
  const navigate = useNavigate()
  const $api = useApi()

  const lectureUrl = `/courses/${courseSlug}/lectures/${lectureSlug}`
  const quizUrl = `/courses/${courseSlug}/lectures/${lectureSlug}/quiz`

  const { data: course } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}', {
    params: { path: { course_slug: courseSlug } },
  })

  const { data } = $api.useSuspenseQuery('get', '/v1/quiz/my-sessions/{session_id}', {
    params: {
      path: { session_id: sessionId },
    },
  })

  // コース単位で理解度チェックが無効なら講義画面へ戻す（URL 直叩き対策）
  if (course.quiz_enabled === false) {
    return <Navigate to={lectureUrl} replace />
  }

  return (
    <QuizResultScreen
      result={data}
      onBack={() => navigate(lectureUrl)}
      onRetry={() => navigate(quizUrl)}
    />
  )
}

export default function QuizResultDetailPage() {
  const navigate = useNavigate()
  const { courseSlug, lectureSlug, sessionId } = useParams<{
    courseSlug: string
    lectureSlug: string
    sessionId: string
  }>()

  if (!courseSlug || !lectureSlug || !sessionId) return null

  const lectureUrl = `/courses/${courseSlug}/lectures/${lectureSlug}`

  return (
    <ImmersiveLayout onClose={() => navigate(lectureUrl)}>
      <QueryErrorResetBoundary>
        {({ reset }) => (
          <ErrorBoundary
            onReset={reset}
            resetKeys={[courseSlug, lectureSlug, sessionId]}
            fallbackRender={({ error, resetErrorBoundary }) => {
              const status = isApiError(error) ? error.status : undefined
              if (status === 404) {
                return <QuizSessionNotFoundScreen onBack={() => navigate(lectureUrl)} />
              }
              if (status === 403) {
                return <QuizSessionAccessDeniedScreen onBack={() => navigate(lectureUrl)} />
              }
              return <ErrorFallback error={error} resetErrorBoundary={resetErrorBoundary} />
            }}
          >
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  {t('common_loading')}
                </div>
              }
            >
              <QuizResultDetailContent
                courseSlug={courseSlug}
                lectureSlug={lectureSlug}
                sessionId={sessionId}
              />
            </Suspense>
          </ErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    </ImmersiveLayout>
  )
}
