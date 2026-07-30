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
  /**
   * 復元先ページ（1-based・full モード専用）。PDF ロード完了後にこのページへ
   * instant スクロールする。未指定 / 2 未満 / 非整数は復元しない。
   * mount 時点の値で確定するため、復元後にこの prop を変えても再スクロールしない
   * （教材切替は親が key で remount して新しい値を渡す）。
   */
  initialPage?: number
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

  // 復元先ページ（issue #1211）。ref にするのは、復元の進行状態が描画に影響せず、親が保存値を
  // 更新して prop が変わっても再スクロールさせないため（教材切替は親の key remount で新値が渡る）。
  // null は復元不要／復元済み。
  const rawInitialPage = props.mode === 'full' ? props.initialPage : undefined
  const pendingRestorePageRef = useRef<number | null>(
    typeof rawInitialPage === 'number' && Number.isInteger(rawInitialPage) && rawInitialPage >= 2
      ? rawInitialPage
      : null
  )
  // 最終幅で寸法が確定した Page の番号集合。確定前のラッパはプレースホルダ高しか持たず、
  // その状態でスクロールすると上のページが後から伸びて着地がズレ、ガード解除後の IO が
  // 1 ページ目を保存して復元が自壊する（実ブラウザで実測）。
  const loadedPagesRef = useRef<Set<number>>(new Set())

  const { data: pdfBlob } = useSuspenseQuery({
    queryKey: ['pdf', stableCacheKey(url), revisedAt],
    queryFn: () => fetchPdf(url),
    retry: false,
    // 同一 (URL, revisedAt) の PDF は不変コンテンツで、差し替えは revisedAt の変化が queryKey
    // ごと切り替える。stale 扱いにするとタブ復帰（refetchOnWindowFocus）のたびに再フェッチされ、
    // 新しい Blob → 新しい object URL → document 再ロード → スクロールが先頭へ戻り IO が
    // 1 ページ目を保存してしまう（タブ切替のたびに閲覧位置が失われる実害。実ブラウザで実測）。
    staleTime: Infinity,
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
    // 復元完了までは観測を親に通知しない（issue #1211）。マウント直後の IO は「最も見えて
    // いるページ＝1」を通知するため、復元スクロールより先に届くと保存済みページが 1 で
    // 上書きされて復元が自壊する。ratio の蓄積は上で続けており（IO は threshold を跨いだ
    // 要素しか再通知しないため捨てると欠ける）、解除後の通知は最新の可視状態から計算される。
    if (pendingRestorePageRef.current != null) return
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

  // フルモード用ページ幅: スクロールコンテナの contentRect.width × zoom を整数量子化。
  // contentRect は box-sizing に応じて content-box / border-box のいずれかを返す。
  const pageWidth = containerSize ? Math.floor(containerSize.width * zoom) : undefined

  // フルモード: 保存済みページへの復元（issue #1211）。復元先の offsetTop は上のページの高さで
  // 決まるので、それらが最終確定してからスクロールする。高さは「最終幅 pageWidth」と「各ページの
  // 寸法確定（onLoadSuccess）」の両方で決まる。pageWidth 未確定の間に届く onLoadSuccess は
  // react-pdf のデフォルト幅での確定で最終幅では高さが変わるため数えない（width→scale が変われば
  // onLoadSuccess は再発火し、最終幅確定後に数え直される）。behavior は instant（auto）＝smooth は
  // 途中ページの IO を余計に発火させるため使わない。
  const handleFullPageLoadSuccess = (pageNumber: number) => {
    if (pageWidth == null) return
    loadedPagesRef.current.add(pageNumber)
    const target = pendingRestorePageRef.current
    if (target == null || numPages == null) return
    const clamped = Math.min(target, numPages)
    for (let page = 1; page <= clamped; page++) {
      if (!loadedPagesRef.current.has(page)) return
    }
    pageRefs.current.get(clamped)?.scrollIntoView({ block: 'start', behavior: 'auto' })
    // ラッパ不在等でスクロールできなくても解除する（復元は 1 回きり・以降のページ保存を止めない）
    pendingRestorePageRef.current = null
  }

  // 復元先ページ自身とそれより上のロード失敗では寸法が確定せず復元が成立しないため、ガードを
  // 解除して以降のページ保存が永久に止まるのを防ぐ（下のページの失敗は着地に影響しないので解除しない）。
  const handleFullPageLoadError = (pageNumber: number) => {
    const target = pendingRestorePageRef.current
    if (target == null || numPages == null) return
    if (pageNumber <= Math.min(target, numPages)) {
      pendingRestorePageRef.current = null
    }
  }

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

  // プレビューモード: contain（コンテナ内に収める）表示。
  // full モードの fit-width と異なり、縦長 PDF がコンテナ高さを超えて見切れないよう
  // ページ実寸のアスペクト比を考慮する。コンテナより縦長なら高さ基準、横長なら幅基準。
  const previewWidth =
    pageAspect != null && previewSize
      ? Math.min(previewSize.width, previewSize.height * pageAspect)
      : previewSize?.width

  const handleLoadSuccess = ({ numPages: count }: { numPages: number }) => {
    // 新しい document のページ寸法確定を数え直す（PDF 差し替えで同じページ数でも、
    // ラッパは作り直されて再びプレースホルダ高から始まるため）
    loadedPagesRef.current.clear()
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
                    renderAnnotationLayer
                    width={pageWidth}
                    onLoadSuccess={() => handleFullPageLoadSuccess(pageNumber)}
                    onLoadError={() => handleFullPageLoadError(pageNumber)}
                  />
                </div>
              ))}
          </Document>
        )}
      </div>
    </div>
  )
}
