import { Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { useShell } from './shell'
import QuizEnabledGuard from './QuizEnabledGuard'
import HomePage from '@/pages/HomePage'
import ChatPage from '@/pages/ChatPage'
import ChangelogPage from '@/pages/ChangelogPage'
import CoursePage from '@/pages/CoursePage'
import LecturePage from '@/pages/LecturePage'
import MaterialPage from '@/pages/MaterialPage'
import QuizPage from '@/pages/QuizPage'
import QuizResultDetailPage from '@/pages/QuizResultDetailPage'
import ErrorFallback from '@/components/ErrorFallback'
import { CHANGELOG_PATH } from '@/features/changelog'
import { useApi } from '@/lib/api-context'
import { useTranslation } from '@/i18n/messages'

function CourseRedirect() {
  const t = useTranslation()
  const $api = useApi()
  const { data } = $api.useSuspenseQuery('get', '/v1/users/me/courses')

  if (!data || data.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
          <p className="text-xl font-semibold">{t('errors_no_courses_title')}</p>
          <p className="text-sm text-muted-foreground">{t('errors_no_courses_description')}</p>
        </div>
      </div>
    )
  }

  return <Navigate to={`/courses/${data[0].slug}`} replace />
}

function CourseRedirectWithSuspense() {
  const t = useTranslation()
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t('common_loading')}
          </div>
        }
      >
        <CourseRedirect />
      </Suspense>
    </ErrorBoundary>
  )
}

export default function AppRoutes() {
  const shell = useShell()
  return (
    <Routes>
      <Route element={shell.layout}>
        <Route path="/" element={<HomePage />} />
        <Route path={CHANGELOG_PATH} element={<ChangelogPage />} />
        <Route path="/chat" element={<Navigate to="/" replace />} />
        <Route path="/courses" element={<CourseRedirectWithSuspense />} />
        <Route path="/chat/:threadId" element={<ChatPage />} />
        <Route path="/courses/:courseSlug" element={<CoursePage />} />
        <Route path="/courses/:courseSlug/lectures/:lectureSlug" element={<LecturePage />} />
        <Route
          path="/courses/:courseSlug/lectures/:lectureSlug/results"
          element={<Navigate to=".." relative="path" replace />}
        />
        {shell.extraRoute}
      </Route>
      <Route element={shell.fullScreen}>
        <Route path="/courses/:courseSlug/materials/:materialId" element={<MaterialPage />} />
        <Route element={<QuizEnabledGuard />}>
          <Route path="/courses/:courseSlug/lectures/:lectureSlug/quiz" element={<QuizPage />} />
          <Route
            path="/courses/:courseSlug/lectures/:lectureSlug/results/:sessionId"
            element={<QuizResultDetailPage />}
          />
        </Route>
      </Route>
    </Routes>
  )
}
