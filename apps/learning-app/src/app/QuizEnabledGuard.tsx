import { Suspense } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import ErrorFallback from '@/components/ErrorFallback'
import { useApi } from '@/lib/api-context'
import { t } from '@/i18n/messages'

function QuizEnabledCheck({
  courseSlug,
  lectureSlug,
}: {
  courseSlug: string
  lectureSlug: string
}) {
  const $api = useApi()
  const { data: course } = $api.useSuspenseQuery('get', '/v1/courses/{course_slug}', {
    params: { path: { course_slug: courseSlug } },
  })

  // コース単位で理解度チェックが無効なら講義画面へ戻す（URL 直叩き対策）
  if (course.quiz_enabled === false) {
    return <Navigate to={`/courses/${courseSlug}/lectures/${lectureSlug}`} replace />
  }

  return <Outlet />
}

/** quiz 関連ルートを束ねる layout route。コースの quiz_enabled が false なら講義画面へ戻す */
export default function QuizEnabledGuard() {
  const { courseSlug, lectureSlug } = useParams<{ courseSlug: string; lectureSlug: string }>()

  if (!courseSlug || !lectureSlug) return null

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('common_loading')}
          </div>
        }
      >
        <QuizEnabledCheck courseSlug={courseSlug} lectureSlug={lectureSlug} />
      </Suspense>
    </ErrorBoundary>
  )
}
