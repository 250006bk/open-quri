import { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react'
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

// 仮想化ウィンドウの片側バッファ（issue #1227）。可視ページの前後にこの枚数を先読みする。
// 25%表示などで複数ページが同時に見える場合は、可視ページすべてを描画対象に含める
const RENDER_OVERSCAN = 2

// ページの scale=1 寸法（PDF ユーザー空間）。プレースホルダ高の算出に使う
type PageDims = { width: number; height: number }

// react-pdf の Page onLoadSuccess が渡す PDFPageProxy のうち、仮想化に使う部分。
// cleanup は描画命令とページ固有の画像資源を解放する
type PdfPageLike = {
  cleanup: () => boolean
}

type VirtualizedPdfPageProps = {
  pageNumber: number
  renderCanvas: boolean
  width?: number
}

function addPageWindow(target: Set<number>, center: number, totalPages: number) {
  const start = Math.max(1, center - RENDER_OVERSCAN)
  const end = Math.min(totalPages, center + RENDER_OVERSCAN)
  for (let page = start; page <= end; page++) {
    target.add(page)
  }
}

/**
 * textLayer を維持したまま canvas だけを仮想化するページ。
 * canvas 描画対象から外れると、Canvas の unmount と同じ passive effect cleanup で
 * PDFPageProxy.cleanup() を要求する。描画タスクが停止中でも PDF.js が完了後に解放を再試行する。
 */
function VirtualizedPdfPage({ pageNumber, renderCanvas, width }: VirtualizedPdfPageProps) {
  const pageRef = useRef<PdfPageLike | null>(null)

  useEffect(() => {
    if (!renderCanvas) return
    return () => {
      pageRef.current?.cleanup()
    }
  }, [renderCanvas])

  return (
    <Page
      pageNumber={pageNumber}
      // react-pdf の Page ルート div は明示寸法を持たず、実高さは通常フローの canvas が作る。
      // renderMode="none" で canvas を外すと Page ルートだけが高さ 0 に潰れるため
      // （textLayer は position:absolute でレイアウト高さに寄与しない）、
      // 実寸を確定済みのラッパへ追随させて textLayer の座標系の土台を保証する
      className="h-full w-full"
      renderMode={renderCanvas ? undefined : 'none'}
      renderTextLayer
      renderAnnotationLayer={renderCanvas}
      width={width}
      onLoadSuccess={(page: PdfPageLike) => {
        pageRef.current = page
      }}
    />
  )
}

// react-pdf の Document onLoadSuccess が渡す PDFDocumentProxy のうち、使う部分の構造的サブセット。
// getPage → getViewport は document のパース結果だけで解決し、画像デコードや canvas 描画を伴わない
type PdfDocumentLike = {
  numPages: number
  getPage: (pageNumber: number) => Promise<{
    getViewport: (opts: { scale: number }) => { width: number; height: number }
  }>
}

// getPage が全滅した場合の最終フォールバック寸法（US Letter・pdf.js の既定と同じ）。
// document 自体が読めていれば実際にはまず到達しない
const FALLBACK_PAGE_DIMS: PageDims = { width: 612, height: 792 }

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
   * 画面の開始側半分タップで前ページ、終了側半分タップで次ページに移動する。
   */
  tapNavigation?: boolean
}

/**
 * full モード: 全ページ fit-width 縦スクロール表示。
 * ページ送りはスクロールで行うため `currentPage` / `tapNavigation` を受け取らない。
 * `zoom` はコンテナ幅に対する倍率（0.25〜4.0、デフォルト 1.0＝全幅1枚）。
 * canvas は可視ページすべてと前後2ページだけ描画される（仮想化・issue #1227）。
 * textLayer は全ページ維持。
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
 * メモリ対策として canvas（画像デコードを伴う）は可視ページと前後2ページだけ描画し、
 * 範囲外は事前確定した高さのプレースホルダ＋textLayer のみとする（仮想化・issue #1227）。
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
  // 仮想化ウィンドウの中心（＝最も見えているページ）。復元がある場合は復元先で初期化し、
  // 復元スクロールの直後から復元先の canvas が描かれているようにする（issue #1227）
  const [anchorPage, setAnchorPage] = useState<number>(() => pendingRestorePageRef.current ?? 1)
  // IO が現在交差中と観測している全ページ。低倍率で複数ページが同時に見える場合も、
  // この集合を描画対象に含めて可視ページを白紙にしない
  const [visiblePages, setVisiblePages] = useState<Set<number>>(() => new Set())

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
  // フルモード: 全ページの scale=1 寸法（ページ番号 → PageDims）。document パース直後に
  // getViewport で一括確定し、全ラッパへ描画前に高さを与える。これにより範囲外ページの
  // 領域・スクロールバー長・任意ページの offsetTop が canvas 描画なしで正しくなる
  const [pageDims, setPageDims] = useState<Map<number, PageDims> | null>(null)
  // document 差し替え時に旧 document の寸法応答（非同期）が新 document を上書きしないための世代番号
  const dimsRequestIdRef = useRef(0)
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

  ioCallbackRef.current = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      const pageNum = Number((entry.target as HTMLElement).dataset.pageNumber)
      if (!Number.isNaN(pageNum)) {
        latestRatio.current.set(pageNum, entry.intersectionRatio)
      }
    }
    const nextVisiblePages = new Set<number>()
    for (const [page, ratio] of latestRatio.current) {
      if (ratio > 0) nextVisiblePages.add(page)
    }
    setVisiblePages((previous) => {
      if (
        previous.size === nextVisiblePages.size &&
        [...previous].every((page) => nextVisiblePages.has(page))
      ) {
        return previous
      }
      return nextVisiblePages
    })
    // 復元完了までは観測を親に通知しない（issue #1211）。マウント直後の IO は「最も見えて
    // いるページ＝1」を通知するため、復元スクロールより先に届くと保存済みページが 1 で
    // 上書きされて復元が自壊する。仮想化アンカーも復元先で初期化済みのため動かさない。
    // ratio の蓄積は上で続けており（IO は threshold を跨いだ要素しか再通知しないため
    // 捨てると欠ける）、解除後の通知は最新の可視状態から計算される。
    //
    // ガードの解除条件は「IO が復元先ページの可視を観測したバッチ」。スクロール実行時に
    // 解除すると、スクロール前（1 ページ目表示時点）に記録済みの観測が解除後に配信されて
    // 1 が通知される race がある（実ブラウザで実測）。復元先の可視が届いた時点なら、
    // それより古い観測は既に処理済み＝漏れない。
    const pendingTarget = pendingRestorePageRef.current
    if (pendingTarget != null) {
      const clamped = numPages != null ? Math.min(pendingTarget, numPages) : pendingTarget
      const targetSeen = entries.some(
        (entry) =>
          Number((entry.target as HTMLElement).dataset.pageNumber) === clamped &&
          entry.intersectionRatio > 0
      )
      if (!targetSeen) return
      pendingRestorePageRef.current = null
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
      // 仮想化ウィンドウの中心を追随させる（同値なら React が再レンダーを省略する）
      setAnchorPage(bestPage)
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
  // 決まる。全ラッパの高さは pageDims（getViewport の一括確定）と pageWidth から描画前に
  // 確定するため、その 2 つと numPages が揃った時点で即スクロールできる（canvas の描画完了を
  // 待つ必要はない）。behavior は instant（auto）＝smooth は途中ページの IO を余計に発火させる
  // ため使わない。
  //
  // ガード（pendingRestorePageRef）はここでは解除せず、IO が復元先の可視を観測した時点で
  // 解除する（ioCallback 側）。ガードが生きている間に依存値が変われば再スクロールするため、
  // 初回描画でスクロールバーが出現して pageWidth が縮み、全ページの高さが変わって着地が
  // ズレるケース（実ブラウザで 64px のズレを実測）も、直後の再スクロールで補正される。
  // 復元前の先頭ページを 1 フレームも見せないよう、描画前に走る useLayoutEffect でスクロールする。
  useLayoutEffect(() => {
    const target = pendingRestorePageRef.current
    if (target == null) return
    if (numPages == null || pageDims == null || pageWidth == null) return
    const clamped = Math.min(target, numPages)
    const wrapper = pageRefs.current.get(clamped)
    if (wrapper == null) {
      // 復元不能（ラッパ不在）。IO の解除条件も永久に満たされないため、ここで解除して
      // 以降のページ保存が止まるのを防ぐ
      pendingRestorePageRef.current = null
      return
    }
    wrapper.scrollIntoView({ block: 'start', behavior: 'auto' })
  }, [numPages, pageDims, pageWidth])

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

  const handleLoadSuccess = (pdf: PdfDocumentLike) => {
    const count = pdf.numPages
    setParsed(true)
    setNumPages(count)
    setError(false)
    onLoadSuccess?.(count)
    if (mode === 'full') {
      latestRatio.current.clear()
      setVisiblePages(new Set())
      // 全ページの寸法を一括確定する（issue #1227）。getViewport はパース済み document の
      // メタデータ参照のみで、画像デコード・canvas 描画は発生しない。
      // document 差し替え時は世代番号で旧応答を破棄する（差し替え後の再確定を上書きしない）
      const requestId = ++dimsRequestIdRef.current
      setPageDims(null)
      void (async () => {
        const results = await Promise.allSettled(
          Array.from({ length: count }, (_, i) =>
            pdf.getPage(i + 1).then((page) => page.getViewport({ scale: 1 }))
          )
        )
        if (dimsRequestIdRef.current !== requestId) return
        const dims = new Map<number, PageDims>()
        let fallback: PageDims | null = null
        results.forEach((result, i) => {
          if (result.status === 'fulfilled' && result.value.width > 0 && result.value.height > 0) {
            const value = { width: result.value.width, height: result.value.height }
            dims.set(i + 1, value)
            fallback ??= value
          }
        })
        // 取得に失敗したページは成功ページの寸法で代替する（高さ 0 の穴＝スクロール破綻を防ぐ。
        // 同一資料内のページ寸法はほぼ均一なため近似として十分）
        const fallbackDims = fallback ?? FALLBACK_PAGE_DIMS
        for (let page = 1; page <= count; page++) {
          if (!dims.has(page)) dims.set(page, fallbackDims)
        }
        setPageDims(dims)
      })()
    }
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
                      className="absolute inset-y-0 start-0 w-1/2 disabled:pointer-events-none"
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
                      className="absolute inset-y-0 end-0 w-1/2 disabled:pointer-events-none"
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
            <ChevronLeft className="size-4 rtl:-scale-x-100" />
          </button>
          <span className="text-xs text-muted-foreground">
            <bdi dir="ltr">
              {currentPage} / {totalPages ?? '?'}
            </bdi>
          </span>
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={totalPages != null && currentPage >= totalPages}
            className="p-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
            aria-label="次のページ"
          >
            <ChevronRight className="size-4 rtl:-scale-x-100" />
          </button>
        </div>
      </div>
    )
  }

  const canvasPages = new Set<number>()
  if (numPages != null) {
    for (const visiblePage of visiblePages) {
      addPageWindow(canvasPages, visiblePage, numPages)
    }
    // IO の初回配信前と復元中は anchor 周辺も描画し、初期ページを白紙にしない。
    if (visiblePages.size === 0 || pendingRestorePageRef.current != null) {
      addPageWindow(canvasPages, Math.min(anchorPage, numPages), numPages)
    }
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
      {/* scrollbar-gutter: コンテンツ描画で縦スクロールバーが出現するとコンテナ幅が縮み、
          確定済みの全ページ高さが再計算されて復元スクロールの着地がズレる（実ブラウザで
          64px を実測）。ガター領域を最初から確保して幅の再計測を根絶する。
          （overlay スクロールバーの環境＝iOS 等では元々幅を消費しないため無影響） */}
      <div
        ref={ioRootRef}
        className="flex w-full flex-1 overflow-auto px-4 py-4 [scrollbar-gutter:stable]"
      >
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
              pageDims != null &&
              Array.from({ length: numPages }, (_, i) => i + 1).map((pageNumber) => {
                const dims = pageDims.get(pageNumber)
                // ラッパの高さを描画前に確定する。react-pdf は scale = width / 実寸幅 →
                // canvas style.height = floor(実寸高 × scale) と計算するため、浮動小数の
                // 計算順まで同じ式にして 1px のズレも作らない
                const wrapperHeight =
                  pageWidth != null && dims != null
                    ? Math.floor(dims.height * (pageWidth / dims.width))
                    : undefined
                return (
                  <div
                    key={pageNumber}
                    data-page-number={pageNumber}
                    ref={registerPageRef(pageNumber)}
                    // bg-white: 範囲外ページのプレースホルダを「白紙のページ」として見せる
                    // （PDF のページ地色は dark テーマでも白のため固定値でよい）
                    className="mx-auto mb-4 bg-white"
                    style={{ width: pageWidth, height: wrapperHeight }}
                  >
                    {/* 範囲外は canvas と AnnotationLayer を外し、textLayer だけを残す。
                        canvas を外す際は VirtualizedPdfPage がページ固有の画像資源も解放する。 */}
                    <VirtualizedPdfPage
                      pageNumber={pageNumber}
                      renderCanvas={canvasPages.has(pageNumber)}
                      width={pageWidth}
                    />
                  </div>
                )
              })}
          </Document>
        )}
      </div>
    </div>
  )
}
