import { useRef, useState, useEffect, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { useSuspenseQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, FileX } from 'lucide-react'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { stableCacheKey } from './stableCacheKey'
import { PdfSkeleton } from './PdfSkeleton'

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

async function fetchPdf(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.blob()
}

export type FitMode = 'width' | 'height'

export type PdfViewerProps = {
  url: string
  mode: 'preview' | 'full'
  revisedAt?: string
  currentPage: number
  totalPages?: number
  fitMode?: FitMode
  onPageChange: (page: number) => void
  onLoadSuccess?: (numPages: number) => void
  onError?: () => void
  /** ページが表示領域に収まっているかどうかを報告する */
  onFitStatusChange?: (fits: boolean) => void
  /** ページアスペクト比に基づくデフォルトフィットモードを報告する（初回ページ読み込み時） */
  onSuggestFitMode?: (mode: FitMode) => void
  /**
   * タップによるページ送り領域を有効にする（モバイル全画面のみ想定）。
   * 画面左半分タップで前ページ、右半分タップで次ページに移動する。
   * ページが viewport に収まっていない（スクロールが必要な）ときは、スクロール操作と
   * 衝突しないよう自動的に無効化される。full モードでのみ機能する。
   */
  tapNavigation?: boolean
}

/**
 * PDF ビューアコンポーネント。
 * preview モード: ContentPreviewDialog 内のサムネイル表示
 * full モード: MaterialScreen の全画面表示
 *
 * 高さ契約: どちらのモードも外枠は `h-full` で親要素に追従する。
 * 呼び出し側は親要素に明示的な高さを与えること。contain 計算
 * (`previewWidth = min(w, h×aspect)`) は ResizeObserver で親サイズを測るため、
 * 親の高さが 0 または未定義の場合は正しくフィットしない。
 */
export function PdfViewer({
  url,
  mode,
  revisedAt,
  currentPage,
  totalPages,
  fitMode = 'width',
  onPageChange,
  onLoadSuccess,
  onError,
  onFitStatusChange,
  onSuggestFitMode,
  tapNavigation = false,
}: PdfViewerProps) {
  // キーボード操作: ← → でページ移動（テキスト入力中はスキップ）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) {
        return
      }
      if (e.key === 'ArrowLeft' && currentPage > 1) {
        onPageChange(currentPage - 1)
      } else if (e.key === 'ArrowRight' && (totalPages == null || currentPage < totalPages)) {
        onPageChange(currentPage + 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentPage, totalPages, onPageChange])

  const { data: pdfBlob } = useSuspenseQuery({
    queryKey: ['pdf', stableCacheKey(url), revisedAt],
    queryFn: () => fetchPdf(url),
    retry: false,
  })

  // Object URL は effect 内で生成・破棄を対にし、StrictMode の再マウントでも安全にする。
  // commit 後に生成した URL を state に保持し、react-pdf に安定した値を渡す。
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  useEffect(() => {
    const url = URL.createObjectURL(pdfBlob)
    // effect 内の setState は外部リソースの同期であり、cascading render ではないため lint を抑制する。
    setBlobUrl(url) // eslint-disable-line react-hooks/set-state-in-effect
    return () => URL.revokeObjectURL(url)
  }, [pdfBlob])

  const [parsed, setParsed] = useState(false)
  const [error, setError] = useState(false)
  // ページが viewport に収まっているか（タップ送り領域の有効/無効判定に使う）。
  // 収まっていない＝縦/横スクロールが必要な状態では、スクロール操作とタップが
  // 衝突するためタップ送りを無効化する。
  const [pageFits, setPageFits] = useState(true)
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | undefined>(
    undefined
  )
  const [pageAspect, setPageAspect] = useState<number | undefined>(undefined)
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number } | undefined>(
    undefined
  )
  const suggestedRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode !== 'preview') return
    const el = previewRef.current
    if (!el) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        const w = Math.floor(entry.contentRect.width)
        const h = Math.floor(entry.contentRect.height)
        setPreviewSize((prev) => {
          if (prev && Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2) {
            return prev
          }
          return { width: w, height: h }
        })
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [mode])

  // プレビューモード: コンテナに収まるページ幅を計算。
  // float のまま react-pdf に渡すと `--user-unit` が float64 の 1 ULP 単位で
  // 動けるようになり、canvas 寸法 → Page wrapper の min-content → ResizeObserver
  // 経路でフィードバックループが発生しうるため、整数に量子化して断ち切る。
  const previewWidth =
    previewSize && pageAspect
      ? Math.floor(Math.min(previewSize.width, previewSize.height * pageAspect))
      : previewSize?.width

  useEffect(() => {
    if (mode !== 'full') return
    const el = containerRef.current
    if (!el) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        const w = Math.floor(entry.contentRect.width)
        const h = Math.floor(entry.contentRect.height)
        setContainerSize((prev) => {
          if (prev && Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2) {
            return prev
          }
          return { width: w, height: h }
        })
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [mode])

  const handlePageLoadSuccess = useCallback(
    (page: { width: number; height: number }) => {
      if (page.height > 0) {
        const aspect = page.width / page.height
        setPageAspect(aspect)
        if (!suggestedRef.current && onSuggestFitMode) {
          suggestedRef.current = true
          onSuggestFitMode(aspect >= 1 ? 'width' : 'height')
        }
      }
    },
    [onSuggestFitMode]
  )

  // フィットモードに応じたページ幅を計算
  const computedWidth =
    mode === 'full' && containerSize
      ? fitMode === 'height' && pageAspect
        ? containerSize.height * pageAspect
        : containerSize.width
      : undefined

  // ページが表示領域に収まっているかを判定・報告
  useEffect(() => {
    if (mode !== 'full' || !containerSize || !pageAspect) return

    let fits: boolean
    if (fitMode === 'width') {
      // 横フィット: 縦に収まるかチェック
      const renderedHeight = containerSize.width / pageAspect
      fits = renderedHeight <= containerSize.height
    } else {
      // 縦フィット: 横に収まるかチェック
      const renderedWidth = containerSize.height * pageAspect
      fits = renderedWidth <= containerSize.width
    }
    // effect 内の setState は計測値の同期であり cascading render ではないため lint を抑制する。
    setPageFits(fits) // eslint-disable-line react-hooks/set-state-in-effect
    onFitStatusChange?.(fits)
  }, [mode, containerSize, pageAspect, fitMode, onFitStatusChange])

  const handleLoadSuccess = ({ numPages }: { numPages: number }) => {
    setParsed(true)
    setError(false)
    onLoadSuccess?.(numPages)
  }

  const handleLoadError = () => {
    setError(true)
    onError?.()
  }

  if (mode === 'preview') {
    return (
      <div className="relative flex h-full flex-col">
        {!parsed && !error && (
          <div className="absolute inset-0 z-10">
            <PdfSkeleton />
          </div>
        )}
        {/* キャンバス領域 */}
        <div
          ref={previewRef}
          className="flex flex-1 items-center justify-center overflow-hidden bg-muted/30"
        >
          {error && (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <FileX className="size-6" />
              <p className="text-xs">読み込みに失敗しました</p>
            </div>
          )}
          {!error && blobUrl && (
            <Document
              file={blobUrl}
              onLoadSuccess={handleLoadSuccess}
              onLoadError={handleLoadError}
              className={`transition-opacity duration-300 ease-out ${parsed ? 'opacity-100' : 'opacity-0'}`}
            >
              {/* PDF ページの実寸に一致する wrapper。タップ送り領域をページ範囲だけに限定し、
                  ページ外の余白タップを無反応にする。 */}
              <div className="relative w-fit">
                <Page
                  pageNumber={currentPage}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  width={previewWidth}
                  onLoadSuccess={handlePageLoadSuccess}
                />

                {/* タップによるページ送り（モバイルのみ）。左半分タップで前ページ、右半分タップで次ページ。
                    preview モードはページをコンテナに必ず収める設計のため、full と違い fit 判定は不要。
                    タッチ専用の補助レイヤーなので aria-hidden + tabIndex={-1} で a11y ツリーから外す。
                    可視のコントロールストリップ（前のページ / 次のページ）が SR・キーボードの正規導線。 */}
                {tapNavigation && parsed && (
                  <>
                    <button
                      type="button"
                      aria-label="前のページへ移動"
                      aria-hidden="true"
                      tabIndex={-1}
                      onClick={() => {
                        if (currentPage > 1) onPageChange(currentPage - 1)
                      }}
                      disabled={currentPage <= 1}
                      className="absolute inset-y-0 left-0 w-1/2 disabled:pointer-events-none"
                    />
                    <button
                      type="button"
                      aria-label="次のページへ移動"
                      aria-hidden="true"
                      tabIndex={-1}
                      onClick={() => {
                        if (totalPages == null || currentPage < totalPages) {
                          onPageChange(currentPage + 1)
                        }
                      }}
                      disabled={totalPages != null && currentPage >= totalPages}
                      className="absolute inset-y-0 right-0 w-1/2 disabled:pointer-events-none"
                    />
                  </>
                )}
              </div>
            </Document>
          )}
        </div>

        {/* コントロールストリップ */}
        <div className="flex h-8 items-center justify-between border-t border-border bg-background/50 px-2">
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
            aria-label="前のページ"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-xs text-muted-foreground">
            {currentPage} / {totalPages ?? '?'}
          </span>
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={totalPages != null && currentPage >= totalPages}
            className="p-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
            aria-label="次のページ"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    )
  }

  // full モード
  return (
    <div className="relative flex h-full flex-col items-center bg-background">
      {!parsed && !error && (
        <div className="absolute inset-0 z-10">
          <PdfSkeleton />
        </div>
      )}
      <div ref={containerRef} className="flex w-full flex-1 overflow-auto px-4 py-4">
        {error && (
          <div className="m-auto flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <FileX className="size-10" />
            <p className="text-sm">読み込みに失敗しました</p>
          </div>
        )}
        {!error && blobUrl && (
          <Document
            file={blobUrl}
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleLoadError}
            className={`m-auto transition-opacity duration-800 ease-out ${parsed ? 'opacity-100' : 'opacity-0'}`}
          >
            {/* PDF ページの実寸に一致する wrapper。タップ送り領域をページ範囲だけに限定し、
                ページ外の余白やフローティング操作 UI（閉じる / チャット）と重ならないようにする。 */}
            <div className="relative w-fit">
              <Page
                pageNumber={currentPage}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                width={computedWidth}
                onLoadSuccess={handlePageLoadSuccess}
              />

              {/* タップによるページ送り（モバイル全画面のみ）。左半分タップで前ページ、右半分タップで次ページ。
                  ページが収まっていない（pageFits=false）ときはスクロール優先のため非表示にする。
                  z-index は付けない: DOM 後段のフローティング操作 UI（× / チャット）を前面に残し、
                  ページ上端に重なってもそれらのタップを奪わないため。
                  タッチ専用の補助レイヤーなので aria-hidden + tabIndex={-1} で a11y ツリーから外す。
                  可視のツールバー（material_page_prev / material_page_next）が SR・キーボードの正規導線。 */}
              {tapNavigation && parsed && pageFits && (
                <>
                  <button
                    type="button"
                    aria-label="前のページへ移動"
                    aria-hidden="true"
                    tabIndex={-1}
                    // ImmersiveLayout の <main onClick> へ伝播させない。伝播すると操作 UI 表示トグルが
                    // 毎回発火し、ページめくりのたびにヘッダーが点滅する（チラつきの原因）。
                    onClick={(e) => {
                      e.stopPropagation()
                      if (currentPage > 1) onPageChange(currentPage - 1)
                    }}
                    disabled={currentPage <= 1}
                    className="absolute inset-y-0 left-0 w-1/2 disabled:pointer-events-none"
                  />
                  <button
                    type="button"
                    aria-label="次のページへ移動"
                    aria-hidden="true"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (totalPages == null || currentPage < totalPages) {
                        onPageChange(currentPage + 1)
                      }
                    }}
                    disabled={totalPages != null && currentPage >= totalPages}
                    className="absolute inset-y-0 right-0 w-1/2 disabled:pointer-events-none"
                  />
                </>
              )}
            </div>
          </Document>
        )}
      </div>
    </div>
  )
}
