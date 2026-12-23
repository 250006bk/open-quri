import { Suspense, useCallback, useState } from 'react'
import { Link, Outlet, useParams } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { useTranslation } from '@/i18n/messages'
import { AppLayout } from '@/shells/web/components/AppLayout'
import { Sidebar } from '@/features/navigation'
import ErrorFallback from '@/components/ErrorFallback'
import { useLayoutStore } from '@/stores/layoutStore'
import { UpdateShowcase, useChangelogLink } from '@/features/changelog'
import { useRenameThread } from '@/features/chat'
import { SettingsDialog } from '@/features/settings'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { CourseOverviewMap } from '@/features/course-map/CourseOverviewMap'
import mapData from '@/features/course-map/courseMapData.json'
import newsData from '@/features/course-map/newsData.json'
import { useViewTransitionNavigate as useNavigate } from '@/lib/useViewTransitionNavigate'
import { useApi } from '@/lib/api-context'

function WebShellContent() {
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const isDesktop = useIsDesktop()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const renameChat = useRenameThread()
  const changelogLink = useChangelogLink()
  const [view, setView] = useState<'chat' | 'map'>('chat')
  const [initialPrompt, setInitialPrompt] = useState<string | null>(null)

  const params = useParams<{ courseSlug?: string }>()
  const navigate = useNavigate()
  const $api = useApi()

  const { data: coursesData } = $api.useSuspenseQuery('get', '/v1/users/me/courses')

  const courseSlug =
    params.courseSlug ??
    coursesData?.find((course) => course.closes_at == null)?.slug ??
    coursesData?.[0]?.slug

  const { data: lecturesData } = $api.useQuery(
    'get',
    '/v1/courses/{course_slug}/lectures',
    {
      params: {
        path: { course_slug: courseSlug ?? '' },
      },
    },
    {
      enabled: !!courseSlug,
    }
  )

  const handleSelectLecture = (lectureNum: number) => {
    if (!courseSlug) return

    const lecture = lecturesData?.find((item) => {
      const match = item.title.match(/第(\d+)回/)
      return match?.[1] === String(lectureNum)
    })

    if (!lecture) return

    setView('chat')
    navigate(`/courses/${courseSlug}/lectures/${lecture.slug}`)
  }

  const handleAskQuriFromMap = (promptText: string) => {
    setInitialPrompt(promptText)
    setView('chat')
    navigate('/')
  }

  const consumeInitialPrompt = useCallback(() => {
    setInitialPrompt(null)
  }, [])

  return (
    <>
      <AppLayout
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        renderHomeLink={(props) => <Link to="/" {...props} />}
        sidebar={
          <Sidebar
            onSettings={() => setSettingsOpen(true)}
            onRenameChat={renameChat}
            {...changelogLink}
          />
        }
      >
        <div className="h-full">
          <div
            className="sticky top-0 z-10 flex min-h-14 items-center justify-center border-b border-slate-200 bg-white/95 px-4 backdrop-blur"
            role="tablist"
            aria-label="画面切り替え"
          >
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'chat'}
                onClick={() => setView('chat')}
                className={
                  'rounded-md px-3 py-1.5 text-sm font-semibold transition ' +
                  (view === 'chat'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900')
                }
              >
                既存画面
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={view === 'map'}
                onClick={() => setView('map')}
                className={
                  'rounded-md px-3 py-1.5 text-sm font-semibold transition ' +
                  (view === 'map'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900')
                }
              >
                講座マップ
              </button>
            </div>
          </div>

          {view === 'chat' ? (
            <div className="h-[calc(100%-3.5rem)]">
              <Outlet
                context={{
                  initialPrompt,
                  consumeInitialPrompt,
                }}
              />
            </div>
          ) : (
            <CourseOverviewMap
              mapData={mapData}
              newsItems={newsData.items}
              onAskQuri={handleAskQuriFromMap}
              onSelectLecture={handleSelectLecture}
            />
          )}
        </div>
      </AppLayout>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      {/* 狭い画面でサイドバーを開いている間は、バナーが見えているのに押せない */}
      <UpdateShowcase hideBanner={!isDesktop && sidebarOpen} />
    </>
  )
}

export default function WebShell() {
  const t = useTranslation()
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center">{t('common_loading')}</div>
        }
      >
        <WebShellContent />
      </Suspense>
    </ErrorBoundary>
  )
}
