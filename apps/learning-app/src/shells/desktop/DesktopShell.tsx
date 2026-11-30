import { Suspense, useMemo, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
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
import { PlatformProvider, type Platform } from '@/lib/platform'

function DesktopShellContent() {
  const navigate = useNavigate()
  const { sidebarOpen, toggleSidebar } = useLayoutStore()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const renameChat = useRenameThread()
  const changelogLink = useChangelogLink()
  const title = useCurrentPageTitle()
  const slidesOpen = useSlidesPanelStore((state) => state.deckId !== null)
  const openDeck = useSlidesPanelStore((state) => state.openDeck)
  const queryClient = useQueryClient()
  const platform = useMemo<Platform>(() => {
    // 欄はスライドをキャッシュするので、AI が書き換えたら、そのスライドのクエリだけを読み直させる
    const refetchSlideDeck = (deckId: string) =>
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [, path, init] }) =>
          String(path).startsWith('/v1/slide-decks/') &&
          (init as { params?: { path?: { deck_id?: string } } } | undefined)?.params?.path
            ?.deck_id === deckId,
      })
    return {
      openSlideDeck: (deckId) => {
        openDeck(deckId)
        refetchSlideDeck(deckId)
      },
      slideDeckChanged: refetchSlideDeck,
    }
  }, [openDeck, queryClient])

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
