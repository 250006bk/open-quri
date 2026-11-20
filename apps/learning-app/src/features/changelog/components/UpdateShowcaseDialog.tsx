import { useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import { useUiLocale } from '@/stores/localeStore'
import type { ShowcaseEntry } from '../constants'
import { toChangelogLocale } from '../content'

type UpdateShowcaseDialogProps = {
  entry: ShowcaseEntry
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: React.ComponentProps<typeof DialogContent>['onCloseAutoFocus']
}

export function UpdateShowcaseDialog({
  entry,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: UpdateShowcaseDialogProps) {
  const t = useTranslation()
  const uiLocale = toChangelogLocale(useUiLocale())
  const { steps } = entry.showcase
  const pageCount = steps.length
  const [page, setPage] = useState(0)

  // 常にマウントされたままなので、自分で戻さないと前回のページが残る
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) setPage(0)
  }

  const isLastPage = page === pageCount - 1
  const step = steps[page]

  const goTo = (next: number) => setPage(Math.min(pageCount - 1, Math.max(0, next)))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') goTo(page + 1)
          if (event.key === 'ArrowLeft') goTo(page - 1)
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        /* safe-area の片側分だけ引くと、中央寄せしたカードが反対側にはみ出す */
        /* 高さだけを詰めると、画像と文字の比率が崩れる */
        /* 固定領域の高さを変えると縮尺計算がずれ、カードが画面からはみ出す */
        /* 短いスマートフォン画面でカード全体を縮めると、本文が最小文字サイズを下回る */
        className="flex w-[343px] max-w-none flex-col gap-0 overflow-hidden bg-showcase-surface p-0 scale-[min(1,calc((100dvw-1.5rem)/343px),calc((100dvh-1.5rem-2*env(safe-area-inset-bottom))/424px))] min-[560px]:w-[620px] sm:max-w-none min-[560px]:scale-[min(1,calc((100dvw-2rem)/620px),calc((100dvh-3rem-2*env(safe-area-inset-bottom))/578px))]"
      >
        <DialogClose
          aria-label={t('common_close')}
          className="tap-target absolute right-2 top-2 z-10 flex items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:right-4 lg:top-4"
        >
          <X className="size-4" />
        </DialogClose>
        {/* ページを送っても見出しの差し替えは読み上げられないので、ここで通知する */}
        <span aria-live="polite" className="sr-only">
          {step.title[uiLocale]}
        </span>
        {/* pr-12 を外すと、見出しが右上の閉じるボタンに潜り込む */}
        <div className="shrink-0 pb-4 pl-6 pr-12 pt-5 min-[560px]:pl-8 min-[560px]:pt-6">
          <DialogTitle className="line-clamp-2 min-h-[54px] text-lg font-semibold leading-normal min-[560px]:line-clamp-1 min-[560px]:min-h-0 min-[560px]:text-xl">
            {step.title[uiLocale]}
          </DialogTitle>
        </div>
        {/* ここに overflow-y を付けるとダイアログにスクロールが出る */}
        <div className="flex min-h-0 shrink items-center justify-center overflow-hidden px-6 min-[560px]:px-8">
          <img
            src={step.image}
            alt=""
            className="aspect-[16/10] w-full rounded-lg bg-muted object-cover"
            draggable={false}
          />
        </div>
        {/* min-h を外すと、説明の行数でステップごとに画像の位置が変わる */}
        <DialogDescription className="line-clamp-2 min-h-[64px] px-6 pt-4 text-sm leading-6 text-secondary-foreground min-[560px]:min-h-[68px] min-[560px]:px-8 min-[560px]:pt-5">
          {step.description[uiLocale]}
        </DialogDescription>

        {/* shrink-0 を外すと、低いビューポートでナビが潰れて押せなくなる */}
        <div className="mt-auto flex shrink-0 items-center justify-end gap-3 px-6 py-5 min-[560px]:px-8 min-[560px]:py-6">
          {/* 戻るボタンの幅を1ページ目で詰めると、ページ送り時にドットが左右へ飛ぶ */}
          <button
            type="button"
            onClick={() => goTo(page - 1)}
            disabled={page === 0}
            className={cn(
              'tap-target-y inline-flex items-center gap-1 rounded-sm px-1 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              page === 0 && 'invisible'
            )}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {t('changelog_showcase_back')}
          </button>
          {pageCount > 1 && (
            <div aria-hidden="true" className="mx-auto flex gap-1.5">
              {Array.from({ length: pageCount }, (_, i) => (
                <span
                  key={i}
                  className={
                    i === page
                      ? 'h-1.5 w-4 rounded-full bg-accent'
                      : 'size-1.5 rounded-full bg-muted-foreground opacity-30'
                  }
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => (isLastPage ? onOpenChange(false) : goTo(page + 1))}
            className="tap-target-y inline-flex items-center gap-1 rounded-sm px-1 py-2 text-sm font-semibold text-accent transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isLastPage ? (
              t('changelog_showcase_done')
            ) : (
              <>
                {t('changelog_showcase_next')}
                <ChevronRight className="size-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
