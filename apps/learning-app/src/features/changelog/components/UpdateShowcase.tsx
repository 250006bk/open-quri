import { useUiLocale } from '@/stores/localeStore'
import { useUpdateShowcase } from '../hooks/useUpdateShowcase'
import { toChangelogLocale } from '../locale'
import { UpdateShowcaseBanner } from './UpdateShowcaseBanner'
import { UpdateShowcaseDialog } from './UpdateShowcaseDialog'

type UpdateShowcaseProps = {
  /** バナーを出しても押せないとき（シェルの配置で覆われているとき）は true */
  hideBanner: boolean
}

export function UpdateShowcase({ hideBanner }: UpdateShowcaseProps) {
  const uiLocale = toChangelogLocale(useUiLocale())
  const { entry, isBannerVisible, isDialogOpen, openShowcase, closeShowcase, dismissBanner } =
    useUpdateShowcase()

  if (!entry) return null

  return (
    <>
      {isBannerVisible && !hideBanner && (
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
