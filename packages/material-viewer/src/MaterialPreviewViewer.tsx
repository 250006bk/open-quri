import { Suspense, useState } from 'react'
import { PdfViewer } from './PdfViewer'
import { NotebookViewer } from './NotebookViewer'
import { NotebookSkeleton } from './NotebookSkeleton'
import { PdfSkeleton } from './PdfSkeleton'
import { detectMaterialType } from './detectMaterialType'

export type MaterialPreviewViewerProps = {
  url: string
  /**
   * ルート要素に与える Tailwind class（高さ指定用、例: `h-[60vh]`、`flex-1`）。
   * preview viewer は親レイアウトに依存しない高さを持つため、consumer が必ず指定する。
   *
   * PDF の contain 計算 (`previewWidth = min(w, h×aspect)`) は ResizeObserver で
   * 親サイズを測るため、最終的に高さ 0 になる class を渡すとビューアが描画されない。
   */
  className: string
  /** キャッシュ無効化用の改訂日時（ファイル差し替え時にキャッシュを破棄する） */
  revisedAt?: string
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
  /** Notebook のシンタックスハイライトテーマ（省略時は 'light'） */
  theme?: 'light' | 'dark'
  /**
   * タップによるページ送り領域を有効にする（モバイル想定）。
   * 画面左半分タップで前ページ、右半分タップで次ページに移動する。PDF のみ対応。
   */
  tapNavigation?: boolean
}

/**
 * 教材プレビュー用ビューア — content_url の拡張子に応じて PDF / Notebook を自動選択する。
 * PDF はビューア内のページ送りボタンに連動するため、ページ state を内部管理する。
 *
 * 高さ契約: ルート要素が `className` で指定された高さで描画される。consumer は親レイアウトに
 * 依存せず明示的な高さを与える。
 *
 * Wrapper 仕様（旧 `MaterialViewer` からの意図的な変更点）:
 *  - notebook 分岐: 外側 `<div className={className}>` の内側に固定の `h-full overflow-hidden`
 *    wrapper を持つ。旧実装の「`className` 指定で `overflow-hidden` を完全置換」ではなく、
 *    notebook の overflow 抑制は preview の内部仕様として常時保証する。
 *  - unknown 分岐: 同様に内側で `flex h-full items-center justify-center` を常時適用し、
 *    placeholder の中央寄せを consumer の `className` から独立させる。
 *
 * `onLoadSuccess` は意図的に公開しない（YAGNI: PdfViewer 内蔵のページコントロールが
 * ページ表示を担うため、consumer 側でページ総数を観測する必要がない）。
 */
export function MaterialPreviewViewer({
  url,
  className,
  revisedAt,
  initialPage,
  theme = 'light',
  tapNavigation,
}: MaterialPreviewViewerProps) {
  const materialType = detectMaterialType(url)
  const [currentPage, setCurrentPage] = useState(initialPage ?? 1)
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined)

  if (materialType === 'notebook') {
    return (
      <div className={className}>
        <div className="h-full overflow-hidden">
          <Suspense fallback={<NotebookSkeleton />}>
            <NotebookViewer url={url} revisedAt={revisedAt} theme={theme} />
          </Suspense>
        </div>
      </div>
    )
  }

  if (materialType === 'pdf') {
    return (
      <div className={className}>
        <Suspense fallback={<PdfSkeleton />}>
          <PdfViewer
            url={url}
            mode="preview"
            revisedAt={revisedAt}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            onLoadSuccess={setTotalPages}
            tapNavigation={tapNavigation}
          />
        </Suspense>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">利用できないコンテンツです</p>
      </div>
    </div>
  )
}
