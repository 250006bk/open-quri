import { ArrowRight, Rocket, X } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'

type UpdateShowcaseBannerProps = {
  title: string
  onOpen: () => void
  onDismiss: () => void
}

export function UpdateShowcaseBanner({ title, onOpen, onDismiss }: UpdateShowcaseBannerProps) {
  const t = useTranslation()
  return (
    <div
      className={cn(
        'group fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-[calc(1rem+env(safe-area-inset-left))] z-40 w-[min(256px,calc(100vw-2rem))] animate-in fade-in slide-in-from-bottom-[calc(100%+2.5rem)] duration-[450ms] delay-[600ms] ease-[cubic-bezier(0.2,0.9,0.3,1.15)] motion-reduce:animate-none',
        // 外すと、遅延中にバナーが最終位置で見えてしまう
        'fill-mode-backwards',
        // bottom を下げるとサイドバー下端のユーザー行に被る
        'lg:bottom-[4.25rem]'
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${t('changelog_showcase_banner_open')}: ${title}`}
        className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-background py-2.5 pl-3 pr-2.5 text-left shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {/* 地の色の線を外すと、翼が胴体と繋がって塊になる */}
        <Rocket
          className="size-4 shrink-0 text-accent"
          fill="currentColor"
          stroke="var(--background)"
          strokeWidth={1.5}
          aria-hidden="true"
        >
          {/* この重ね描きを外すと、炎だけが線のぶん痩せる */}
          <path
            d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"
            fill="currentColor"
            stroke="none"
          />
        </Rocket>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-normal text-foreground">
            {t('changelog_showcase_banner_heading')}
          </span>
          {/* line-clamp を外すと、見出しが長い回だけバナーが上へ伸びる */}
          {/* block を足すと line-clamp の display 指定が上書きされて効かなくなる */}
          <span className="line-clamp-2 text-xs leading-normal text-secondary-foreground">
            {title}
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
      {/* 点滅をカード本体に載せると shadow-md が周期的に消える */}
      <span
        aria-hidden
        className="pulse-accent-border pointer-events-none absolute inset-0 rounded-xl border border-transparent"
      />
      <button
        type="button"
        data-slot="showcase-dismiss"
        onClick={onDismiss}
        aria-label={t('changelog_showcase_banner_dismiss')}
        /* ホバーを持たない端末で隠すと、閉じる手段が無くなる */
        className="tap-target absolute -right-[18px] -top-[18px] flex items-center justify-center rounded-full opacity-0 transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring group-hover:opacity-100 lg:-right-1.5 lg:-top-1.5 [@media(hover:none)]:opacity-100"
      >
        <span className="flex size-5 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors group-hover:text-foreground">
          <X className="size-3" />
        </span>
      </button>
    </div>
  )
}
