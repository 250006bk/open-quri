import { Suspense } from 'react'
import { PdfViewer } from './PdfViewer'
import { NotebookViewer } from './NotebookViewer'
import { NotebookSkeleton } from './NotebookSkeleton'
import { PdfSkeleton } from './PdfSkeleton'
import { detectMaterialType } from './detectMaterialType'

export type MaterialFullViewerProps = {
  // --- 一般 prop（教材ソースと表示テーマ） ---
  url: string
  /** キャッシュ無効化用の改訂日時（ファイル差し替え時にキャッシュを破棄する） */
  revisedAt?: string
  /** Notebook のシンタックスハイライトテーマ（省略時は 'light'） */
  theme?: 'light' | 'dark'

  // --- 観測用 prop ---
  /** IO が観測した現在ページ番号を親に通知する（縦スクロール位置から算出） */
  onPageChange: (page: number) => void
  /** PDF ロード完了時にページ総数を通知する */
  onLoadSuccess?: (totalPages: number) => void

  // --- 表示制御 prop ---
  /** PDF の表示倍率（0.25〜4.0、デフォルト 1.0 = 全幅1枚表示） */
  zoom?: number
  /**
   * PDF の復元先ページ（1-based）。ロード完了後にこのページへスクロールする。
   * 未指定 / 2 未満 / 非整数は復元しない。notebook はページ概念を持たないため無視される。
   */
  initialPage?: number
}

/**
 * 教材全画面ビューア — content_url の拡張子に応じて PDF / Notebook を自動選択する。
 *
 * Prop の分類:
 *  - 一般 prop: `url` / `revisedAt` / `theme`。教材ソースと表示テーマ。
 *  - 観測用 prop: `onPageChange` / `onLoadSuccess`。PDF は全ページ縦スクロールで表示し、
 *    現在ページ・総ページ数を親（`MaterialPage` など）に通知する片方向データフロー。
 *  - 表示制御 prop: `zoom` / `initialPage`。PDF ページの表示倍率と復元先ページ。
 *
 * 高さ契約: 親レイアウトが高さを与える前提で、ビューア自身は wrapper を持たず内部の
 * `h-full` で親に追従する。`className` を受け取る口は意図的に持たない。
 */
export function MaterialFullViewer({
  url,
  revisedAt,
  theme = 'light',
  onPageChange,
  onLoadSuccess,
  zoom,
  initialPage,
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
          onPageChange={onPageChange}
          onLoadSuccess={onLoadSuccess}
          zoom={zoom}
          initialPage={initialPage}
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
