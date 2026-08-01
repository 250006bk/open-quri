import { cn } from '@/lib/utils'

export function ContentCard({
  icon,
  label,
  description,
  notice,
  suffix,
  leading,
  actions,
  selected,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  description?: string
  /** description の直下に表示する補助テキスト（例: チャット参照対象外の告知） */
  notice?: React.ReactNode
  /** カード右端に表示する追加コンテンツ（ゲージ等） */
  suffix?: React.ReactNode
  /** アイコンの前に表示するコンテンツ（選択チェックボックス等） */
  leading?: React.ReactNode
  /**
   * カード右端に置く操作要素（ダウンロードボタン等）。
   * onClick の当たり判定の外に描画されるため、カード本体のクリックとは独立して押せる。
   */
  actions?: React.ReactNode
  /** 選択状態。true でカードを強調する（選択モード用） */
  selected?: boolean
  onClick?: () => void
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <div
      className={cn(
        'group flex items-center gap-3 rounded-xl border bg-card/80 p-4 backdrop-blur-sm transition-colors hover:bg-muted/80',
        selected ? 'border-primary ring-1 ring-primary' : 'border-border'
      )}
    >
      {leading && <div className="shrink-0">{leading}</div>}
      <Comp
        onClick={onClick}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-3 text-left',
          onClick && 'cursor-pointer'
        )}
      >
        <div className="shrink-0 text-muted-foreground">{icon}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">{label}</div>
          {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
          {notice && (
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {notice}
            </div>
          )}
        </div>
      </Comp>
      {suffix && <div className="shrink-0">{suffix}</div>}
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  )
}
