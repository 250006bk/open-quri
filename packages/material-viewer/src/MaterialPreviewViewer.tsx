import { Suspense, useState } from 'react'
import { PdfViewer } from './PdfViewer'
import { NotebookViewer } from './NotebookViewer'
import { NotebookSkeleton } from './NotebookSkeleton'
import { PdfSkeleton } from './PdfSkeleton'
import { detectMaterialType } from './detectMaterialType'

export type MaterialPreviewViewerProps = {
  url: string
  /** ルートの高さを決める class（例: `h-[60vh]`）。高さ 0 になると PDF のページ幅を測れず描画されない */
  className: string
  /** キャッシュ無効化用の改訂日時（ファイル差し替え時にキャッシュを破棄する） */
  revisedAt?: string
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
  /** Notebook のシンタックスハイライトテーマ（省略時は 'light'） */
  theme?: 'light' | 'dark'
  /** 開始側半分のタップで前ページ、終了側半分で次ページへ送る（PDF のみ） */
  tapNavigation?: boolean
}

/** ページ表示は内蔵のページコントロールが担うため、ページ state を内部で持ち onLoadSuccess は公開しない */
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
