import { Suspense, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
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

function WebShellContent() {
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const isDesktop = useIsDesktop()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const renameChat = useRenameThread()
  const changelogLink = useChangelogLink()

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
          <Outlet />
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
