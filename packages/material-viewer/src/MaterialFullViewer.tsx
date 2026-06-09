import { Suspense } from 'react'
import { PdfViewer } from './PdfViewer'
import type { FitMode } from './PdfViewer'
import { NotebookViewer } from './NotebookViewer'
import { NotebookSkeleton } from './NotebookSkeleton'
import { PdfSkeleton } from './PdfSkeleton'
import { detectMaterialType } from './detectMaterialType'

// `FitMode` は `MaterialFullViewer` の制御 prop として公開する。
// 内部の `PdfViewer` 由来であることを呼び出し側が意識しなくて済むよう、
// adapter である `MaterialFullViewer` 経由で re-export する。
export type { FitMode }

export type MaterialFullViewerProps = {
  // --- 一般 prop（教材ソースと表示テーマ） ---
  url: string
  /** キャッシュ無効化用の改訂日時（ファイル差し替え時にキャッシュを破棄する） */
  revisedAt?: string
  /** Notebook のシンタックスハイライトテーマ（省略時は 'light'） */
  theme?: 'light' | 'dark'

  // --- 制御 prop（親が状態を保持する。viewer は受け取った値を表示するだけ） ---
  /** 親が管理する現在ページ番号。`onPageChange` と対で動作する */
  currentPage: number
  /** ページ変更を親に通知する */
  onPageChange: (page: number) => void
  /** 親が管理する PDF のフィットモード（`'width'` / `'height'`） */
  fitMode: FitMode

  // --- 観測 prop（viewer から親へ状態通知する。すべて optional） ---
  /**
   * 親が保持する PDF のページ総数。`PdfViewer` の keyboard handler が末尾ページ判定に
   * 使うため、`onLoadSuccess` で受け取った値を pass-through する想定。
   */
  totalPages?: number
  /** PDF ロード完了時にページ総数を通知する */
  onLoadSuccess?: (totalPages: number) => void
  /** 現在ページが viewport に収まっているかを通知する */
  onFitStatusChange?: (fits: boolean) => void
  /** PDF アスペクト比から推奨されるフィットモードを通知する */
  onSuggestFitMode?: (mode: FitMode) => void
  /**
   * タップによるページ送り領域を有効にする（モバイル全画面のみ想定）。
   * 画面左半分タップで前ページ、右半分タップで次ページに移動する。PDF のみ対応。
   */
  tapNavigation?: boolean
}

/**
 * 教材全画面ビューア — content_url の拡張子に応じて PDF / Notebook を自動選択する。
 *
 * Prop の分類:
 *  - 一般 prop: `url` / `revisedAt` / `theme`。教材ソースと表示テーマ。
 *  - 制御 prop（必須）: `currentPage` / `onPageChange` / `fitMode`。親（`MaterialScreen` など）
 *    が完全に状態を保持し、viewer は受け取った値で描画するだけ。
 *  - 観測 prop（optional）: `totalPages` / `onLoadSuccess` / `onFitStatusChange` /
 *    `onSuggestFitMode`。viewer から親に状態を通知する片方向データフロー。
 *
 * 高さ契約: 親レイアウトが高さを与える前提で、ビューア自身は wrapper を持たず内部の
 * `h-full` で親に追従する。`className` を受け取る口は意図的に持たない。
 */
export function MaterialFullViewer({
  url,
  revisedAt,
  theme = 'light',
  currentPage,
  onPageChange,
  fitMode,
  totalPages,
  onLoadSuccess,
  onFitStatusChange,
  onSuggestFitMode,
  tapNavigation,
}: MaterialFullViewerProps) {
  const materialType = detectMaterialType(url)

  if (materialType === 'notebook') {
    return (
      <Suspense fallback={<NotebookSkeleton />}>
        <NotebookViewer url={url} revisedAt={revisedAt} theme={theme} />
      </Suspense>
    )
  }

  if (materialType === 'pdf') {
    return (
      <Suspense fallback={<PdfSkeleton />}>
        <PdfViewer
          url={url}
          mode="full"
          revisedAt={revisedAt}
          currentPage={currentPage}
          totalPages={totalPages}
          fitMode={fitMode}
          onPageChange={onPageChange}
          onLoadSuccess={onLoadSuccess}
          onFitStatusChange={onFitStatusChange}
          onSuggestFitMode={onSuggestFitMode}
          tapNavigation={tapNavigation}
        />
      </Suspense>
    )
  }

  return (
    <div className="flex h-full items-center justify-center">
      <p className="text-sm text-muted-foreground">利用できないコンテンツです</p>
    </div>
  )
}
