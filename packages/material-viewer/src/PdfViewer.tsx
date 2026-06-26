import { useRef, useState, useEffect, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import type { DocumentProps } from 'react-pdf'
import { useSuspenseQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, FileX } from 'lucide-react'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { stableCacheKey } from './stableCacheKey'
import { PdfSkeleton } from './PdfSkeleton'

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

// 日本語など CID-keyed フォントを含む PDF は CMap が無いとグリフをデコードできず文字化けする。
// worker と同じ unpkg CDN（同一バージョン）から CMap（packed）と標準フォントを読み込む。
// react-pdf は options に新しい参照を渡すたびに Document を再読み込みするため、
// モジュールレベルの安定した定数として一度だけ生成する。
const PDF_OPTIONS: NonNullable<DocumentProps['options']> = {
  cMapUrl: `//unpkg.com/pdfjs-dist@${pdfjs.version}/cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `//unpkg.com/pdfjs-dist@${pdfjs.version}/standard_fonts/`,
}

async function fetchPdf(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.blob()
}

type PdfViewerCommonProps = {
  url: string
  revisedAt?: string
  /** preview: コントロールストリップの末尾ページ判定に使う。full: 親のヘッダ表示用（viewer は描画に使わない） */
  totalPages?: number
  /** preview: ページ送りボタン操作の通知。full: IO が観測した現在ページの通知 */
  onPageChange: (page: number) => void
  onLoadSuccess?: (numPages: number) => void
  onError?: () => void
}

/**
 * preview モード: ContentPreviewDialog 内の単一ページサムネイル表示。
 * `currentPage` が描画するページを駆動し、`tapNavigation` でタップ送り領域を出せる。
 */
export type PdfViewerPreviewProps = PdfViewerCommonProps & {
  mode: 'preview'
  /** 描画する現在ページ（preview のみ駆動値） */
  currentPage: number
  /**
   * タップによるページ送り領域を有効にする（preview モード専用）。
   * 画面左半分タップで前ページ、右半分タップで次ページに移動する。
   */
  tapNavigation?: boolean
}

/**
 * full モード: 全ページ fit-width 縦スクロール表示。
 * ページ送りはスクロールで行うため `currentPage` / `tapNavigation` を受け取らない。
 * `zoom` はコンテナ幅に対する倍率（0.25〜4.0、デフォルト 1.0＝全幅1枚）。
 */
export type PdfViewerFullProps = PdfViewerCommonProps & {
  mode: 'full'
  /** コンテナ幅に対する倍率（0.25〜4.0、デフォルト 1.0＝全幅1枚） */
  zoom?: number
}

export type PdfViewerProps = PdfViewerPreviewProps | PdfViewerFullProps

/**
 * PDF ビューアコンポーネント。
 * preview モード: ContentPreviewDialog 内のサムネイル表示（単一ページ＋コントロールストリップ）
 * full モード: 全ページ fit-width 縦スクロール表示。ページ送りはスクロールで行い、
 * IntersectionObserver で最も見えているページ番号を onPageChange で親に通知する。
 *
 * 高さ契約: どちらのモードも外枠は `h-full` で親要素に追従する。呼び出し側は親要素に
 * 明示的な高さを与えること。ページ幅は ResizeObserver で親（preview は previewRef、
 * full は scroll コンテナ）の幅を測って算出するため、高さが 0 になると preview は描画されない。
 */
export function PdfViewer(props: PdfViewerProps) {
  const { url, mode, revisedAt, totalPages, onPageChange, onLoadSuccess, onError } = props
  // フルモード用 zoom: コンテナ幅に対する倍率（デフォルト 1.0 = 全幅＝1枚表示）
  const zoom = props.mode === 'full' ? (props.zoom ?? 1.0) : 1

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
    setBlobUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [pdfBlob])

  const [parsed, setParsed] = useState(false)
  const [error, setError] = useState(false)
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | undefined>(
    undefined
  )
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number } | undefined>(
    undefined
  )
  const [numPages, setNumPages] = useState<number | null>(null)
  const [pageAspect, setPageAspect] = useState<number | null>(null)
  const ioRootRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const ioRef = useRef<IntersectionObserver | null>(null)
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
  // IntersectionObserver callback: 各エントリの可視率を latestRatio に蓄積し、毎回その全体から
  // 最も見えているページを再計算して onPageChange に通知する。処理は小さな Map の単純走査で、
  // 蓄積状態から都度ベストを求める冪等な計算のため、rAF デバウンスを足しても正しさは変わらない。
  const ioCallbackRef = useRef<((entries: IntersectionObserverEntry[]) => void) | null>(null)
  const latestRatio = useRef<Map<number, number>>(new Map())

  // ref callback pattern: IO 再生成せずに最新の state を IO callback から参照するため render 中に更新する
  // eslint-disable-next-line react-hooks/refs
  ioCallbackRef.current = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      const pageNum = Number((entry.target as HTMLElement).dataset.pageNumber)
      if (!Number.isNaN(pageNum)) {
        latestRatio.current.set(pageNum, entry.intersectionRatio)
      }
    }
    let bestPage: number | null = null
    let bestRatio = 0
    for (const [page, ratio] of latestRatio.current) {
      if (ratio > bestRatio) {
        bestRatio = ratio
        bestPage = page
      }
    }
    if (bestPage != null) {
      onPageChange(bestPage)
    }
  }

  // フルモード: ResizeObserver でスクロールコンテナ幅を計測 → pageWidth を算出。
  useEffect(() => {
    if (mode !== 'full') return
    const el = ioRootRef.current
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

  // フルモード: IntersectionObserver で各ページラッパの可視率を監視。
  // IntersectionObserver が使えない環境（jsdom 等）では無視する。
  useEffect(() => {
    if (mode !== 'full') return
    if (typeof IntersectionObserver === 'undefined') return
    const root = ioRootRef.current
    if (!root) return

    // 初期化時に前回の ratio をクリア（PDF 再読み込み等で numPages が変わった場合に
    // 古いページ番号が残るのを防ぐ）
    latestRatio.current.clear()

    const io = new IntersectionObserver((entries) => ioCallbackRef.current?.(entries), {
      root,
      threshold: [0, 0.25, 0.5, 0.75, 1],
    })
    ioRef.current = io

    // 既に DOM にあるページラッパを observe
    pageRefs.current.forEach((el) => io.observe(el))

    return () => {
      io.disconnect()
      ioRef.current = null
    }
  }, [mode, numPages])

  // プレビューモード: コンテナに収まるように計測。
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

  // フルモード用ページ幅: スクロールコンテナの contentRect.width × zoom を整数量子化。
  // contentRect は box-sizing に応じて content-box / border-box のいずれかを返す。
  const pageWidth = containerSize ? Math.floor(containerSize.width * zoom) : undefined

  // プレビューモード: contain（コンテナ内に収める）表示。
  // full モードの fit-width と異なり、縦長 PDF がコンテナ高さを超えて見切れないよう
  // ページ実寸のアスペクト比を考慮する。コンテナより縦長なら高さ基準、横長なら幅基準。
  const previewWidth =
    pageAspect != null && previewSize
      ? Math.min(previewSize.width, previewSize.height * pageAspect)
      : previewSize?.width

  const handleLoadSuccess = ({ numPages: count }: { numPages: number }) => {
    setParsed(true)
    setNumPages(count)
    setError(false)
    onLoadSuccess?.(count)
  }

  // ページの実寸アスペクト比を取得。preview モードで contain 表示に使う。
  const handlePageLoadSuccess = (page: {
    getViewport: (opt: { scale: number }) => { width: number; height: number }
  }) => {
    const viewport = page.getViewport({ scale: 1 })
    if (viewport.width > 0 && viewport.height > 0) {
      setPageAspect(viewport.width / viewport.height)
    }
  }

  // react-pdf が渡す Error を捨てず、診断のため console に残す（プロジェクトにログ基盤が無いため）。
  const handleLoadError = (loadError: Error) => {
    console.error('PDF の読み込みに失敗しました', loadError)
    setError(true)
    onError?.()
  }

  // ページラッパの ref を登録し、IO が有効なら observe する
  const registerPageRef = useCallback(
    (pageNumber: number) => (el: HTMLDivElement | null) => {
      if (el) {
        pageRefs.current.set(pageNumber, el)
        ioRef.current?.observe(el)
      } else {
        pageRefs.current.delete(pageNumber)
      }
    },
    []
  )

  if (props.mode === 'preview') {
    const { currentPage, tapNavigation = false } = props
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
              options={PDF_OPTIONS}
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

                {/* タップによるページ送り（モバイルのみ）。preview モードは
                    可視のコントロールストリップ（前のページ / 次のページ）が正規導線。
                    タッチ専用の補助レイヤーなので aria-hidden + tabIndex={-1} で a11y ツリーから外す。 */}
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

  // full モード: 全ページ fit-width 縦スクロール
  return (
    <div className="relative flex h-full flex-col items-center bg-background">
      {!parsed && !error && (
        <div className="absolute inset-0 z-10">
          <PdfSkeleton />
        </div>
      )}
      {/* overflow-auto: zoom >100% 時に横スクロールを有効にする */}
      <div ref={ioRootRef} className="flex w-full flex-1 overflow-auto px-4 py-4">
        {error && (
          <div className="m-auto flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <FileX className="size-10" />
            <p className="text-sm">読み込みに失敗しました</p>
          </div>
        )}
        {!error && blobUrl && (
          <Document
            file={blobUrl}
            options={PDF_OPTIONS}
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleLoadError}
            className={`mx-auto transition-opacity duration-800 ease-out ${parsed ? 'opacity-100' : 'opacity-0'}`}
          >
            {numPages != null &&
              Array.from({ length: numPages }, (_, i) => i + 1).map((pageNumber) => (
                <div
                  key={pageNumber}
                  data-page-number={pageNumber}
                  ref={registerPageRef(pageNumber)}
                  className="mx-auto mb-4"
                >
                  <Page
                    pageNumber={pageNumber}
                    renderTextLayer
                    renderAnnotationLayer={false}
                    width={pageWidth}
                  />
                </div>
              ))}
          </Document>
        )}
      </div>
    </div>
  )
}
