import { useIsDesktop } from '@/lib/useMediaQuery'
import { useLayoutStore } from '@/stores/layoutStore'
import { useUiLocale } from '@/stores/localeStore'
import { useUpdateShowcase } from '../hooks/useUpdateShowcase'
import { toChangelogLocale } from '../content'
import { UpdateShowcaseBanner } from './UpdateShowcaseBanner'
import { UpdateShowcaseDialog } from './UpdateShowcaseDialog'

export function UpdateShowcase() {
  const uiLocale = toChangelogLocale(useUiLocale())
  const isDesktop = useIsDesktop()
  const sidebarOpen = useLayoutStore((s) => s.sidebarOpen)
  const { entry, isBannerVisible, isDialogOpen, openShowcase, closeShowcase, dismissBanner } =
    useUpdateShowcase()

  if (!entry) return null

  // 出したままだと、サイドバーを開いている間は見えているのに押せない
  const isCoveredBySidebar = !isDesktop && sidebarOpen

  return (
    <>
      {isBannerVisible && !isCoveredBySidebar && (
        <UpdateShowcaseBanner
          title={entry.title[uiLocale]}
          onOpen={openShowcase}
          onDismiss={dismissBanner}
        />
      )}
      <UpdateShowcaseDialog
        entry={entry}
        open={isDialogOpen}
        onOpenChange={(open) => {
          if (!open) closeShowcase()
        }}
        /* 既定のフォーカス復帰に任せると、閉じた後のフォーカスが body へ落ちる */
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          document.querySelector('main')?.focus()
        }}
      />
    </>
  )
}
