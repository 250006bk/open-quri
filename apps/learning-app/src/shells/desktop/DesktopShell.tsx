import { Suspense, useState } from 'react'
import { Outlet, useNavigate, useParams } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { useTranslation } from '@/i18n/messages'
import { DesktopLayout } from '@/shells/desktop/components/DesktopLayout'
import { Sidebar, useCurrentPageTitle } from '@/features/navigation'
import ErrorFallback from '@/components/ErrorFallback'
import { useLayoutStore } from '@/stores/layoutStore'
import { UpdateShowcase, useChangelogLink } from '@/features/changelog'
import { useRenameThread } from '@/features/chat'
import { useProjects, useProjectsRefetch } from '@/features/projects'
import { SettingsDialog } from '@/features/settings'
import { PlatformProvider } from '@/lib/platform'
import { useDesktopPlatform } from '@/shells/desktop/useDesktopPlatform'
import { useDesktopAside } from '@/shells/desktop/useDesktopAside'

function DesktopShellContent() {
  const navigate = useNavigate()
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const renameChat = useRenameThread()
  const changelogLink = useChangelogLink()
  const { projectId } = useParams<{ projectId: string }>()
  const projects = useProjects()
  const refetchProjects = useProjectsRefetch()
  const pageTitle = useCurrentPageTitle()
  const title = projects?.find((project) => project.id === projectId)?.title ?? pageTitle
  const aside = useDesktopAside()
  const platform = useDesktopPlatform()

  return (
    <PlatformProvider value={platform}>
      <DesktopLayout
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        onBack={() => navigate(-1)}
        onForward={() => navigate(1)}
        title={title}
        sidebar={
          <Sidebar
            onSettings={() => setSettingsOpen(true)}
            onRenameChat={async (id, title) => {
              await renameChat(id, title)
              // プロジェクトの画面にも、属するチャットの名前を出している
              refetchProjects()
            }}
            {...changelogLink}
            projects={
              projects && {
                items: projects,
                activeId: projectId,
                onClick: (id) => navigate(`/projects/${id}`),
              }
            }
          />
        }
        aside={aside}
      >
        <div className="h-full">
          <Outlet />
        </div>
      </DesktopLayout>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      {/* サイドバーは本文の横に並ぶので、バナーを覆わない */}
      <UpdateShowcase hideBanner={false} />
    </PlatformProvider>
  )
}

export default function DesktopShell() {
  const t = useTranslation()
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center">{t('common_loading')}</div>
        }
      >
        <DesktopShellContent />
      </Suspense>
    </ErrorBoundary>
  )
}
