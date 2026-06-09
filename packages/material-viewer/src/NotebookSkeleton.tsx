/**
 * NotebookViewer のスケルトン。
 * Markdown セル + Code セルが交互に並ぶノートブックのレイアウトを模する。
 */
export function NotebookSkeleton() {
  return (
    <div className="h-full overflow-hidden bg-background px-4 pt-14 pb-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        {/* Markdown セル: タイトル + 導入文 */}
        <div className="flex flex-col gap-3">
          <div className="h-8 w-64 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-96 animate-pulse rounded bg-muted" />
        </div>
        {/* Markdown セル: 目次リスト */}
        <div className="flex flex-col gap-2">
          <div className="h-4 w-36 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-44 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-1 h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-36 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-52 animate-pulse rounded bg-muted" />
          <div className="ml-6 h-4 w-56 animate-pulse rounded bg-muted" />
        </div>
        {/* Code セル: import ブロック */}
        <div className="flex rounded-md border border-border">
          <div className="flex w-16 shrink-0 items-start justify-end pr-2 pt-3">
            <div className="h-4 w-10 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-3">
            <div className="h-4 w-44 animate-pulse rounded bg-muted" />
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-52 animate-pulse rounded bg-muted" />
            <div className="h-4 w-56 animate-pulse rounded bg-muted" />
            <div className="h-4 w-60 animate-pulse rounded bg-muted" />
            <div className="h-4 w-52 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 animate-pulse rounded bg-muted" />
            <div className="mt-2 h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="h-4 w-80 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 animate-pulse rounded bg-muted" />
            <div className="mt-2 h-4 w-36 animate-pulse rounded bg-muted" />
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
          </div>
        </div>
        {/* Markdown セル: セクション見出し */}
        <div className="flex flex-col gap-3">
          <div className="h-7 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        </div>
        {/* Code セル */}
        <div className="flex rounded-md border border-border">
          <div className="flex w-16 shrink-0 items-start justify-end pr-2 pt-3">
            <div className="h-4 w-10 animate-pulse rounded bg-muted" />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-3">
            <div className="h-4 w-56 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 animate-pulse rounded bg-muted" />
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  )
}
