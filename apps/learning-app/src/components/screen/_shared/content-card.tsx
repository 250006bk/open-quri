export function ContentCard({
  icon,
  label,
  description,
  notice,
  suffix,
  actions,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  description?: string
  /** description の直下に表示する補助テキスト（例: チャット参照対象外の告知） */
  notice?: React.ReactNode
  /** カード右端に表示する追加コンテンツ（ゲージ等） */
  suffix?: React.ReactNode
  /**
   * カード右端に置く操作要素（ダウンロードボタン等）。
   * onClick の当たり判定の外に描画されるため、カード本体のクリックとは独立して押せる。
   */
  actions?: React.ReactNode
  onClick?: () => void
}) {
  const content = (
    <>
      <div className="shrink-0 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{label}</div>
        {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
        {notice && (
          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{notice}</div>
        )}
      </div>
    </>
  )
  return (
    // 余白は外枠ではなく中の要素に持たせる。外枠に p-4 を置くと、その 16px が
    // クリックできない帯になってしまう（カード高の半分近くを占める）
    <div className="group flex items-center rounded-xl border border-border bg-card/80 backdrop-blur-sm transition-colors hover:bg-muted/80">
      {onClick ? (
        // type を明示しないと submit になり、form の中に置かれたとき送信を起こしてしまう
        <button
          type="button"
          onClick={onClick}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-4 text-left"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 p-4 text-left">{content}</div>
      )}
      {suffix && <div className="shrink-0 py-4 pr-4">{suffix}</div>}
      {actions && <div className="shrink-0 py-4 pr-4">{actions}</div>}
    </div>
  )
}
