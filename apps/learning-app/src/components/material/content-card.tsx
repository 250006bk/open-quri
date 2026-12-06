export function ContentCard({
  icon,
  label,
  description,
  detail,
  notice,
  actions,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  description?: string
  /** description の下に、同じ文字スタイルで 1 行表示する補足情報（例: 最終更新日時） */
  detail?: React.ReactNode
  /** description と detail の下に表示する補助テキスト（例: チャット参照対象外の告知） */
  notice?: React.ReactNode
  /** カード右端の操作要素。onClick の当たり判定の外に描画するので、カード本体とは独立して押せる */
  actions?: React.ReactNode
  onClick?: () => void
}) {
  const content = (
    <>
      <div className="shrink-0 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{label}</div>
        {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
        {detail && <div className="mt-1 text-xs text-muted-foreground">{detail}</div>}
        {notice && (
          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{notice}</div>
        )}
      </div>
    </>
  )
  return (
    // 余白と hover は本文側に持たせる。外枠に置くと押せない帯ができ、操作要素の上でもカード全体が押せるように見える
    <div className="flex items-center rounded-xl border border-border bg-card/80 backdrop-blur-sm transition-colors has-[[data-card-body]:hover]:bg-muted/80">
      {onClick ? (
        // type を明示しないと submit になり、form の中に置かれたとき送信を起こしてしまう
        <button
          type="button"
          data-card-body
          onClick={onClick}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-4 text-start"
        >
          {content}
        </button>
      ) : (
        <div data-card-body className="flex min-w-0 flex-1 items-center gap-3 p-4 text-start">
          {content}
        </div>
      )}
      {actions && <div className="shrink-0 py-4 pe-4">{actions}</div>}
    </div>
  )
}
