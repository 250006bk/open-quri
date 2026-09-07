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
  /**
   * IO が観測した現在位置を親に通知する（縦スクロール位置から算出）。
   * PDF はページ番号、notebook はセル番号（どちらも 1-based）。
   */
  onPageChange: (page: number) => void
  /** PDF ロード完了時にページ総数を通知する（notebook は呼ばない） */
  onLoadSuccess?: (totalPages: number) => void

  // --- 表示制御 prop ---
  /** PDF の表示倍率（0.25〜4.0、デフォルト 1.0 = 全幅1枚表示） */
  zoom?: number
  /**
   * 復元先の位置（1-based）— PDF はページ番号、notebook はセル番号。描画後にその位置へ
   * スクロールする。未指定 / 2 未満 / 非整数は復元しない。
   */
  initialPage?: number
}

/**
 * 教材全画面ビューア — content_url の拡張子に応じて PDF / Notebook を自動選択する。
 *
 * 高さ契約: 親レイアウトが高さを与える前提で、ビューア自身は wrapper を持たず内部の
 * `h-full` で親に追従する。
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
        <NotebookViewer
          url={url}
          revisedAt={revisedAt}
          theme={theme}
          onCellChange={onPageChange}
          initialCell={initialPage}
        />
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
