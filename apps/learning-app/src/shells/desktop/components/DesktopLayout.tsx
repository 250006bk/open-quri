import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, PanelLeft, PanelLeftClose } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import {
  SidebarNav,
  SidebarUserFooter,
  type SidebarFooterProps,
  type SidebarNavProps,
} from '@/components/layout/sidebar'

type DesktopLayoutProps = SidebarNavProps &
  SidebarFooterProps & {
    sidebarOpen: boolean
    onToggleSidebar: () => void
    onBack: () => void
    onForward: () => void
    /** いま開いている画面の題名。分からなければ出さない */
    title?: string | null
    children: ReactNode
  }

const iconButton =
  'rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground [-webkit-app-region:no-drag]'

// デスクトップ版の窓。上端の行は窓を動かす領域で、左端は macOS の信号機のボタンのために空ける（右から左の言語でも物理的な左）
export function DesktopLayout({
  sidebarOpen,
  onToggleSidebar,
  onBack,
  onForward,
  title,
  children,
  user,
  theme,
  activeChangelog,
  hasUnreadChangelogNotification,
  onSettings,
  onToggleTheme,
  onChangelogClick,
  onLogout,
  ...navProps
}: DesktopLayoutProps) {
  const t = useTranslation()
  const footerProps = {
    user,
    theme,
    activeChangelog,
    hasUnreadChangelogNotification,
    onSettings,
    onToggleTheme,
    onChangelogClick,
    onLogout,
  }

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-10 shrink-0 items-center gap-1 border-b border-border pl-20 pr-3 [-webkit-app-region:drag]">
        <button
          type="button"
          onClick={onToggleSidebar}
          className={iconButton}
          aria-label={t(sidebarOpen ? 'nav_sidebar_close' : 'nav_sidebar_open')}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="size-4 rtl:-scale-x-100" />
          ) : (
            <PanelLeft className="size-4 rtl:-scale-x-100" />
          )}
        </button>
        <button type="button" onClick={onBack} className={iconButton} aria-label={t('nav_back')}>
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <button
          type="button"
          onClick={onForward}
          className={iconButton}
          aria-label={t('nav_forward')}
        >
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </button>
        {title && (
          <span className="min-w-0 truncate ps-2 text-sm font-medium text-foreground" title={title}>
            {title}
          </span>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="flex w-72 shrink-0 flex-col border-e border-border bg-background">
            <nav className="flex-1 overflow-y-auto px-1 py-1">
              <SidebarNav {...navProps} />
            </nav>
            <SidebarUserFooter {...footerProps} />
          </aside>
        )}
        {/* tabIndex を外すと、閉じたダイアログがフォーカスの戻り先を失って body へ落ちる */}
        <main tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
          {children}
        </main>
      </div>
    </div>
  )
}
