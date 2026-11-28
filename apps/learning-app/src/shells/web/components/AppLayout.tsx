import { type ReactNode, useRef } from 'react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { BookOpen, PanelLeftClose, PanelLeft } from 'lucide-react'
import { OverlayPanel } from '@/components/ui/overlay-panel'
import { useIsDesktop } from '@/lib/useMediaQuery'
import {
  SidebarNav,
  SidebarUserFooter,
  type SidebarFooterProps,
  type SidebarNavProps,
} from '@/components/layout/sidebar'

interface AppLayoutProps extends SidebarNavProps, SidebarFooterProps {
  /** サイドバーの開閉状態 */
  sidebarOpen: boolean
  /** サイドバー開閉トグル */
  onToggleSidebar: () => void
  /** メインコンテンツ領域 */
  children: ReactNode
  renderHomeLink?: (props: {
    children: ReactNode
    className: string
    'aria-label': string
  }) => ReactNode
}

// --- サイドバー内部コンポーネント ---

function SidebarPanel({
  onToggleSidebar,
  navProps,
  footerProps,
}: {
  onToggleSidebar: () => void
  navProps: SidebarNavProps & Pick<AppLayoutProps, 'renderHomeLink'>
  footerProps: SidebarFooterProps
}) {
  const t = useTranslation()
  return (
    <>
      {/* ブランドヘッダー + 折りたたみボタン */}
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        {navProps.renderHomeLink?.({
          children: (
            <>
              <BookOpen className="size-4 text-foreground" />
              <span className="text-sm font-semibold text-foreground">
                {t('common_brand_name')}
              </span>
            </>
          ),
          className: 'flex items-center gap-1.5 rounded-md transition-colors hover:opacity-70',
          'aria-label': t('nav_home_link_aria'),
        }) ?? (
          <div className="flex items-center gap-1.5">
            <BookOpen className="size-4 text-foreground" />
            <span className="text-sm font-semibold text-foreground">{t('common_brand_name')}</span>
          </div>
        )}
        <button
          onClick={onToggleSidebar}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target"
          aria-label={t('nav_sidebar_close')}
        >
          <PanelLeftClose className="size-4 rtl:-scale-x-100" />
        </button>
      </header>

      {/* ナビゲーション（スクロール） */}
      <nav className="flex-1 overflow-y-auto px-1 py-1">
        <SidebarNav {...navProps} />
      </nav>

      {/* ユーザーメニュー（固定） */}
      <SidebarUserFooter {...footerProps} />
    </>
  )
}

// --- メインコンポーネント ---

/** チャット中心レイアウト。開始側に折りたたみ可能なサイドバー、反対側に広いコンテンツ領域 */
export function AppLayout({
  sidebarOpen,
  onToggleSidebar,
  children,
  courses,
  activeCourseSlug,
  activeLectureSlug,
  recentChats,
  activeChatId,
  instructorQuestions,
  activeChangelog,
  hasUnreadChangelogNotification,
  user,
  theme,
  renderHomeLink,
  onNewChat,
  onChangelogClick,
  onCourseClick,
  onLectureClick,
  onChatClick,
  onRenameChat,
  onInstructorQuestionClick,
  onSettings,
  onToggleTheme,
  onLogout,
}: AppLayoutProps) {
  const sidebarTriggerRef = useRef<HTMLButtonElement>(null)
  const t = useTranslation()
  const navProps = {
    courses,
    activeCourseSlug,
    activeLectureSlug,
    recentChats,
    activeChatId,
    instructorQuestions,
    renderHomeLink,
    onNewChat,
    onCourseClick,
    onLectureClick,
    onChatClick,
    onRenameChat,
    onInstructorQuestionClick,
  }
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

  // <lg ではサイドバーを Radix overlay（モーダル）として描画する。lg+ では下のインライン aside を使う。
  const isDesktop = useIsDesktop()

  return (
    <div className="flex h-dvh">
      {/* デスクトップサイドバー */}
      <aside
        className={cn(
          'hidden flex-col border-e border-border bg-background transition-[width] duration-200 lg:flex',
          sidebarOpen ? 'w-72' : 'w-0 overflow-hidden border-e-0'
        )}
      >
        <SidebarPanel
          onToggleSidebar={onToggleSidebar}
          navProps={navProps}
          footerProps={footerProps}
        />
      </aside>

      {/* メイン領域 */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* サイドバー開閉ボタン（サイドバー閉じ時: デスクトップ、常時: モバイル） */}
        {/* min-h-14 + pt-safe: ノッチ分を上に確保しつつ、ボタンが切れないよう高さを伸長可にする */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-14 items-center px-4 pt-safe">
          {!sidebarOpen && (
            <button
              onClick={onToggleSidebar}
              className="pointer-events-auto hidden rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground lg:block"
              aria-label={t('nav_sidebar_open')}
            >
              <PanelLeft className="size-4 rtl:-scale-x-100" />
            </button>
          )}
          <button
            onClick={onToggleSidebar}
            ref={sidebarTriggerRef}
            className="pointer-events-auto rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target lg:hidden"
            aria-label={t('nav_menu')}
          >
            <PanelLeft className="size-4 rtl:-scale-x-100" />
          </button>
        </div>

        {/* コンテンツ */}
        {/* tabIndex を外すと、閉じたダイアログがフォーカスの戻り先を失って body へ落ちる */}
        <main tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
          {children}
        </main>
      </div>

      {/* モバイルオーバーレイサイドバー（<lg のみ。Radix で scroll lock / focus trap / aria-modal を満たす） */}
      {!isDesktop && (
        <OverlayPanel
          open={sidebarOpen}
          onOpenChange={(open) => {
            if (!open) onToggleSidebar()
          }}
          side="start"
          ariaLabel={t('nav_menu')}
          restoreFocusRef={sidebarTriggerRef}
        >
          <SidebarPanel
            onToggleSidebar={onToggleSidebar}
            navProps={navProps}
            footerProps={footerProps}
          />
        </OverlayPanel>
      )}
    </div>
  )
}
