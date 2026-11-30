import { Suspense, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { useTranslation } from '@/i18n/messages'
import { DesktopLayout } from '@/shells/desktop/components/DesktopLayout'
import { Sidebar, useCurrentPageTitle } from '@/features/navigation'
import ErrorFallback from '@/components/ErrorFallback'
import { useLayoutStore } from '@/stores/layoutStore'
import { UpdateShowcase, useChangelogLink } from '@/features/changelog'
import { useRenameThread } from '@/features/chat'
import { SettingsDialog } from '@/features/settings'
import { SlidesPanel, useSlidesPanelStore } from '@/features/slides'

function DesktopShellContent() {
  const navigate = useNavigate()
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const renameChat = useRenameThread()
  const changelogLink = useChangelogLink()
  const title = useCurrentPageTitle()
  const slidesOpen = useSlidesPanelStore((state) => state.deckId !== null)

  return (
    <>
      <DesktopLayout
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        onBack={() => navigate(-1)}
        onForward={() => navigate(1)}
        title={title}
        sidebar={
          <Sidebar
            onSettings={() => setSettingsOpen(true)}
            onRenameChat={renameChat}
            {...changelogLink}
          />
        }
        aside={slidesOpen ? <SlidesPanel /> : undefined}
      >
        <div className="h-full">
          <Outlet />
        </div>
      </DesktopLayout>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      {/* サイドバーは本文の横に並ぶので、バナーを覆わない */}
      <UpdateShowcase hideBanner={false} />
    </>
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
