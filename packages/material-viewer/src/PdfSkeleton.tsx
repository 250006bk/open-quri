/**
 * PdfViewer のスケルトン。
 * スライド表紙のレイアウト（ヘッダーバー、タイトル、サブタイトル、フッター）を模する。
 */
export function PdfSkeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-background px-4 py-4">
      <div className="flex aspect-video w-full flex-col rounded bg-muted/20 p-8">
        {/* ヘッダー行: 講座名 + ロゴ */}
        <div className="flex items-start justify-between">
          <div className="h-4 w-48 animate-pulse rounded bg-muted" />
          <div className="size-8 animate-pulse rounded bg-muted" />
        </div>

        {/* 中央: タイトル + 区切り線 + ラボ名 */}
        <div className="flex flex-1 flex-col items-start justify-center gap-4">
          <div className="h-7 w-64 animate-pulse rounded bg-muted" />
          <div className="h-px w-72 bg-muted" />
          <div className="flex flex-col gap-2">
            <div className="h-5 w-44 animate-pulse rounded bg-muted" />
            <div className="h-3 w-56 animate-pulse rounded bg-muted" />
          </div>
        </div>

        {/* フッター */}
        <div className="flex items-end justify-between">
          <div />
          <div className="h-3 w-64 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  )
}
