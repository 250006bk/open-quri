import { cn } from '@/lib/utils'

export function ContentCard({
  icon,
  label,
  description,
  suffix,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  description?: string
  /** カード右端に表示する追加コンテンツ（ゲージ等） */
  suffix?: React.ReactNode
  onClick?: () => void
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      onClick={onClick}
      className={cn(
        'group flex items-center gap-3 rounded-xl border border-border bg-card/80 p-4 text-left backdrop-blur-sm transition-colors hover:bg-muted/80',
        onClick && 'cursor-pointer'
      )}
    >
      <div className="shrink-0 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{label}</div>
        {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
      </div>
      {suffix && <div className="shrink-0">{suffix}</div>}
    </Comp>
  )
}
