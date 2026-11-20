import React, { Suspense } from 'react'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { PdfViewer } from './PdfViewer'

// --- IntersectionObserver / ResizeObserver stubs ---

let ioCallback: IntersectionObserverCallback | null = null
const mockObserve = vi.fn()
const mockDisconnect = vi.fn()

function resetIO() {
  ioCallback = null
  mockObserve.mockClear()
  mockDisconnect.mockClear()
  ;(globalThis as Record<string, unknown>).IntersectionObserver = class {
    observe = mockObserve
    disconnect = mockDisconnect
    unobserve = vi.fn()
    takeRecords = vi.fn()
    root = null
    rootMargin = ''
    thresholds = [] as number[]
    constructor(cb: IntersectionObserverCallback) {
      ioCallback = cb
    }
  }
}

// jsdom は scrollIntoView を実装しないため、呼び出し対象（this）と引数を記録するスタブを
// 与える。ユニットテストの検証範囲は「正しいラッパに正しい引数で呼んだか」まで。
// 実際に N ページ目へ着地するかは実機確認の担当（issue #1211 の検証方針）。
let scrollIntoViewCalls: Array<{ target: Element; arg: unknown }> = []
// 観測中の ResizeObserver。テストの途中でコンテナの幅を変えるときに使う
const observedResizes = new Set<{ observer: ResizeObserver; target: Element }>()

function resizeContainer(width: number) {
  act(() => {
    for (const { observer, target } of [...observedResizes]) {
      const entry = { target, contentRect: { width, height: 1200 } }
      ;(observer as unknown as { cb: ResizeObserverCallback }).cb(
        [entry as unknown as ResizeObserverEntry],
        observer
      )
    }
  })
}

beforeAll(() => {
  // レイアウト済みコンテナを模擬し、observe 時にサイズを同期配信して pageWidth / previewWidth を
  // 確定させる。復元は pageWidth 確定後のみ走るため、mockPdfConfig.resizeContentRect を null に
  // すると「幅未確定」の時間窓を作れる（issue #1211 の pageWidth ゲート検証用）。
  ;(globalThis as Record<string, unknown>).ResizeObserver = class {
    cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) {
      this.cb = cb
    }
    observe(el: Element) {
      observedResizes.add({ observer: this as unknown as ResizeObserver, target: el })
      const rect = mockPdfConfig.resizeContentRect
      if (rect) {
        this.cb(
          [{ target: el, contentRect: rect } as unknown as ResizeObserverEntry],
          this as unknown as ResizeObserver
        )
      }
    }
    unobserve() {}
    disconnect() {
      for (const entry of observedResizes) {
        if (entry.observer === (this as unknown as ResizeObserver)) observedResizes.delete(entry)
      }
    }
  }
  // 常に IntersectionObserver を提供（特化テスト以外は no-op）。
  resetIO()
  Element.prototype.scrollIntoView = function (
    this: Element,
    arg?: boolean | ScrollIntoViewOptions
  ) {
    scrollIntoViewCalls.push({ target: this, arg })
  }
})

// --- react-pdf mock ---

type MockDocumentProps = {
  onLoadSuccess?: (pdf: {
    numPages: number
    getPage: (pageNumber: number) => Promise<{
      getViewport: (opts: { scale: number }) => { width: number; height: number }
    }>
  }) => void
  onLoadError?: (error: Error) => void
  children?: React.ReactNode
  [key: string]: unknown
}

type MockPageProps = {
  pageNumber?: number
  onLoadSuccess?: (page: {
    getViewport: (opts: { scale: number }) => { width: number; height: number }
    cleanup: () => boolean
  }) => void
  [key: string]: unknown
}

// mock の挙動をテストごとに切り替えるための可変設定。
// numPages: Document が onLoadSuccess で返すページ数。
// loadError: 非 null なら onLoadSuccess の代わりに onLoadError(error) を呼ぶ。
const mockPdfConfig = {
  numPages: 5,
  loadError: null as Error | null,
  pageLoadSuccessSpy: vi.fn(),
  // load 副作用（onLoadSuccess/onLoadError の発火 or trigger 登録）を処理し終えたページ番号。
  // size が総ページ数に達したら全ページの load 処理が終わった合図。ラッパ DOM 出現より後に走る
  // 副作用をテスト側が確実に待つための同期点で、beforeEach で空に戻す。回数ではなく集合なので、
  // StrictMode の二重実行でも値が動かない。
  pageEffectDonePages: new Set<number>(),
  // Page に渡された props を記録する（仮想化ウィンドウ / AnnotationLayer の検証に使う）
  pageProps: [] as Array<{
    pageNumber?: number
    renderMode?: string
    renderAnnotationLayer?: boolean
    renderTextLayer?: boolean
    className?: string
  }>,
  lastOptions: undefined as Record<string, unknown> | undefined,
  // true にすると Document の onLoadSuccess/onLoadError を即時に呼ばず、
  // triggerLoad の手動呼び出しまで保留する（ロード完了前の挙動を検証するため）。
  // triggerLoad は defer の有無に関わらず常に保持され、再呼び出しで
  // 「PDF 差し替えによる document 再ロード」（onLoadSuccess の再発火）を再現できる
  deferLoad: false,
  triggerLoad: null as (() => void) | null,
  // ページ番号ごとの scale=1 寸法。未指定ページは 800x1200（プレースホルダ高の検証用）
  pageDimsFor: new Map<number, { width: number; height: number }>(),
  // Page が保持する PDFPageProxy.cleanup の呼び出しをページ番号ごとに記録する
  pageCleanupSpies: new Map<number, ReturnType<typeof vi.fn>>(),
  // 指定ページ番号の document.getPage() を reject させる（寸法フォールバックの検証用）
  getPageErrorFor: [] as number[],
  // ResizeObserver が配信するコンテナサイズ。null にすると配信せず pageWidth を未確定のままにする
  resizeContentRect: { width: 800, height: 1200 } as { width: number; height: number } | null,
}

// react-pdf Document の onLoadSuccess が渡す PDFDocumentProxy の構造的サブセットを作る。
// getPage → getViewport が per-page 寸法の取得経路（PdfViewer の仮想化が高さ確定に使う）
function makeDocumentProxy() {
  return {
    numPages: mockPdfConfig.numPages,
    getPage: (pageNumber: number) => {
      if (mockPdfConfig.getPageErrorFor.includes(pageNumber)) {
        return Promise.reject(new Error('getPage failed'))
      }
      const dims = mockPdfConfig.pageDimsFor.get(pageNumber) ?? { width: 800, height: 1200 }
      return Promise.resolve({
        getViewport: ({ scale }: { scale: number }) => ({
          width: dims.width * scale,
          height: dims.height * scale,
        }),
      })
    },
  }
}

vi.mock('react-pdf', () => ({
  Document: ({ onLoadSuccess, onLoadError, children, options, ...props }: MockDocumentProps) => {
    mockPdfConfig.lastOptions = options as Record<string, unknown> | undefined
    React.useEffect(() => {
      const fire = () => {
        if (mockPdfConfig.loadError) {
          onLoadError?.(mockPdfConfig.loadError)
        } else {
          onLoadSuccess?.(makeDocumentProxy())
        }
      }
      mockPdfConfig.triggerLoad = fire
      if (!mockPdfConfig.deferLoad) {
        fire()
      }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div data-testid="pdf-document" {...(props as Record<string, unknown>)}>
        {children}
      </div>
    )
  },
  Page: ({ pageNumber, onLoadSuccess, ...props }: MockPageProps) => {
    const cleanupSpyRef = React.useRef(vi.fn(() => true))
    if (typeof pageNumber === 'number') {
      mockPdfConfig.pageCleanupSpies.set(pageNumber, cleanupSpyRef.current)
    }
    React.useEffect(() => {
      if (onLoadSuccess) {
        mockPdfConfig.pageLoadSuccessSpy()
        onLoadSuccess({
          getViewport: ({ scale }: { scale: number }) => ({
            width: 800 * scale,
            height: 1200 * scale,
          }),
          cleanup: cleanupSpyRef.current,
        })
      }
      // このページの load 副作用（onLoadSuccess/onLoadError の発火 or trigger 登録）を処理し終えた記録。
      // Page の副作用は passive effect なので data-page-number ラッパの DOM 出現より後の tick で走る。
      // 各テストは「ラッパ数」ではなくこの集合が総ページ数に達するのを待つことで、spy・trigger 登録・
      // ガード解除・復元スクロールが確定してから検証でき、実行順序に依存しなくなる（実測・CI で flaky を確認）。
      if (typeof pageNumber === 'number') {
        mockPdfConfig.pageEffectDonePages.add(pageNumber)
      }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps
    // Page に渡された props を記録（仮想化ウィンドウ / AnnotationLayer の検証に使う）
    mockPdfConfig.pageProps.push({
      pageNumber,
      renderMode: props.renderMode as string | undefined,
      renderAnnotationLayer: props.renderAnnotationLayer as boolean | undefined,
      renderTextLayer: props.renderTextLayer as boolean | undefined,
      className: props.className as string | undefined,
    })
    return <div data-testid="pdf-page" data-page={pageNumber} />
  },
  pdfjs: { GlobalWorkerOptions: { workerSrc: '' } },
}))

// 再レンダーのたびに pageProps へ追記されるため、検証は「ページ番号ごとの最新の記録」で行う
function latestPagePropsByNumber() {
  const latest = new Map<number, (typeof mockPdfConfig.pageProps)[number]>()
  for (const props of mockPdfConfig.pageProps) {
    if (typeof props.pageNumber === 'number') {
      latest.set(props.pageNumber, props)
    }
  }
  return latest
}

// --- Wrapper ---

function Wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary fallback={<div>エラーが発生しました</div>}>
        <Suspense fallback={<div>読み込み中...</div>}>{children}</Suspense>
      </ErrorBoundary>
    </QueryClientProvider>
  )
}

const defaultProps = {
  url: 'https://example.com/test.pdf',
  mode: 'preview' as const,
  currentPage: 1,
  onPageChange: vi.fn(),
}

// 全ページの描画と load 副作用の完了を待つ共通ゲート。
// ラッパの DOM commit（querySelectorAll）だけでは、その後の tick で走る Page の passive effect
// （spy・trigger 登録・ガード解除・復元スクロール）が未確定のまま検証に進む race が残るため、
// pageEffectDonePages の充足も同時に待つ。
async function waitForPagesReady(expected: number) {
  await waitFor(() => {
    expect(document.querySelectorAll('[data-page-number]').length).toBe(expected)
    expect(mockPdfConfig.pageEffectDonePages.size).toBe(expected)
  })
}

// ================================================================
// PdfViewer テスト
// ================================================================

describe('PdfViewer', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new ArrayBuffer(8), { status: 200 })
    )
    // mock 設定をデフォルト（5ページ・エラーなし）に戻す
    mockPdfConfig.numPages = 5
    mockPdfConfig.loadError = null
    mockPdfConfig.pageLoadSuccessSpy.mockClear()
    mockPdfConfig.pageEffectDonePages = new Set()
    mockPdfConfig.pageProps = []
    mockPdfConfig.lastOptions = undefined
    mockPdfConfig.deferLoad = false
    mockPdfConfig.triggerLoad = null
    mockPdfConfig.pageDimsFor = new Map()
    mockPdfConfig.pageCleanupSpies = new Map()
    mockPdfConfig.getPageErrorFor = []
    mockPdfConfig.resizeContentRect = { width: 800, height: 1200 }
    scrollIntoViewCalls = []
    // 毎テスト IntersectionObserver をリセット（beforeAll の assign が
    // restoreAllMocks / React StrictMode 多重マウントで上書きされる場合に備える）
    resetIO()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // --- プレビューモード（従来通り・単一ページサムネイル） ---

  it('プレビューモードでページコントロールとページインジケータを表示する', async () => {
    render(<PdfViewer {...defaultProps} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    expect(screen.getByText('1 / 5')).toBeInTheDocument()
  })

  it('プレビューモードで前/次ボタンを押すと onPageChange が呼ばれる', async () => {
    const onPageChange = vi.fn()
    render(
      <PdfViewer {...defaultProps} currentPage={3} totalPages={5} onPageChange={onPageChange} />,
      { wrapper: Wrapper }
    )

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByLabelText('前のページ'))
    expect(onPageChange).toHaveBeenCalledWith(2)

    fireEvent.click(screen.getByLabelText('次のページ'))
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('プレビューモードで1ページ目は前へボタンが無効になる', async () => {
    render(<PdfViewer {...defaultProps} currentPage={1} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('前のページ')).toBeDisabled()
  })

  it('プレビューモードで最終ページは次へボタンが無効になる', async () => {
    render(<PdfViewer {...defaultProps} currentPage={5} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('次のページ')).toBeDisabled()
  })

  // --- preview タップ送り（tapNavigation・従来通り） ---

  it('プレビューモードで右側タップ領域を押すと次のページに移動する', async () => {
    const onPageChange = vi.fn()
    render(
      <PdfViewer
        {...defaultProps}
        currentPage={3}
        totalPages={5}
        onPageChange={onPageChange}
        tapNavigation
      />,
      { wrapper: Wrapper }
    )

    await waitFor(() => {
      expect(screen.getByLabelText('次のページへ移動')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByLabelText('次のページへ移動'))
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('プレビューモードで左側タップ領域を押すと前のページに移動する', async () => {
    const onPageChange = vi.fn()
    render(
      <PdfViewer
        {...defaultProps}
        currentPage={3}
        totalPages={5}
        onPageChange={onPageChange}
        tapNavigation
      />,
      { wrapper: Wrapper }
    )

    await waitFor(() => {
      expect(screen.getByLabelText('前のページへ移動')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByLabelText('前のページへ移動'))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('プレビューモードで tapNavigation を渡さない場合はタップ領域を表示しない', async () => {
    render(<PdfViewer {...defaultProps} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.queryByLabelText('前のページへ移動')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('次のページへ移動')).not.toBeInTheDocument()
  })

  // --- CMap / 標準フォント設定（日本語など CID-keyed フォントの文字化け防止） ---

  it('Document に CMap と標準フォントの取得先を options で渡す', async () => {
    render(<PdfViewer {...defaultProps} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
    })

    // 日本語 PDF は CID-keyed フォントのデコードに CMap が必須。
    // CMap が無いと文字グリフが欠落して文字化けする。
    expect(mockPdfConfig.lastOptions).toBeDefined()
    expect(mockPdfConfig.lastOptions?.cMapUrl).toMatch(/\/cmaps\/$/)
    expect(mockPdfConfig.lastOptions?.cMapPacked).toBe(true)
    expect(mockPdfConfig.lastOptions?.standardFontDataUrl).toMatch(/\/standard_fonts\/$/)
  })

  // --- onLoadSuccess ---

  it('ドキュメントロード成功時に onLoadSuccess を numPages と共に呼ぶ', async () => {
    const onLoadSuccess = vi.fn()
    render(<PdfViewer {...defaultProps} onLoadSuccess={onLoadSuccess} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(onLoadSuccess).toHaveBeenCalledWith(5)
    })
  })

  // ============================================================
  // フルモード（縦スクロール型）
  // ============================================================

  it('フルモードでは全5ページが縦に並んでレンダリングされる', async () => {
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

    // ページは onLoadSuccess → setNumPages の再レンダー後に描画されるため waitFor で待つ
    await waitFor(() => {
      expect(screen.getAllByTestId('pdf-page')).toHaveLength(5)
    })
  })

  it('フルモードではページ送りボタンが表示されない', async () => {
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
    })

    expect(screen.queryByLabelText('前のページ')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('次のページ')).not.toBeInTheDocument()
  })

  it('フルモードでは矢印キーを押しても onPageChange が呼ばれない', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('フルモードではタップ送り領域が表示されない（縦スクロールのため不要・型でも非対応）', async () => {
    // full モードの PdfViewerProps は tapNavigation を受け取らない（判別共用体で排除済み）。
    // ここでは描画結果としてタップ送り領域が存在しないことを検証する。
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
    })

    expect(screen.queryByLabelText('前のページへ移動')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('次のページへ移動')).not.toBeInTheDocument()
  })

  // --- IntersectionObserver によるページ観測 ---

  it('フルモードで最も見えているページ番号を onPageChange に通知する', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    // ページ描画完了（再レンダー後）を待つ
    await waitFor(() => {
      expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
    })
    const pageWrappers = document.querySelectorAll('[data-page-number]')

    // ページ 3 が一番見えている（ratio 最大）という intersection をエミュレート
    const entries = Array.from(pageWrappers).map((el, i) => ({
      target: el,
      isIntersecting: true,
      intersectionRatio: i === 2 ? 0.9 : 0.1,
      boundingClientRect: {} as DOMRectReadOnly,
      intersectionRect: {} as DOMRectReadOnly,
      rootBounds: null,
      time: 0,
    })) as IntersectionObserverEntry[]

    act(() => {
      ioCallback!(entries, {} as IntersectionObserver)
    })

    // IO コールバックは同期的に onPageChange を呼ぶ
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('フルモードのアンマウント時に IntersectionObserver が disconnect される', async () => {
    const { unmount } = render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
    })

    // ページラッパが observe されている
    expect(mockObserve).toHaveBeenCalled()

    unmount()
    // クリーンアップで disconnect が呼ばれる
    expect(mockDisconnect).toHaveBeenCalled()
  })

  // --- 境界条件 ---

  it('フルモードで1ページのみの PDF では1ページだけレンダリングされる', async () => {
    mockPdfConfig.numPages = 1
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} mode="full" totalPages={1} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(document.querySelectorAll('[data-page-number]').length).toBe(1)
    })

    // 唯一のページが見えていれば onPageChange(1) を通知する
    const wrapper = document.querySelector('[data-page-number="1"]')!
    act(() => {
      ioCallback!(
        [
          {
            target: wrapper,
            isIntersecting: true,
            intersectionRatio: 1,
            boundingClientRect: {} as DOMRectReadOnly,
            intersectionRect: {} as DOMRectReadOnly,
            rootBounds: null,
            time: 0,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      )
    })
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('フルモードで読み込み失敗時にエラー表示し onError を呼ぶ', async () => {
    mockPdfConfig.loadError = new Error('PDF decode failed')
    const onError = vi.fn()
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} onError={onError} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByText('読み込みに失敗しました')).toBeInTheDocument()
    })

    expect(onError).toHaveBeenCalled()
    // 捨てずに console.error で Error を残す
    expect(consoleSpy).toHaveBeenCalledWith('PDF の読み込みに失敗しました', expect.any(Error))
    // エラー時はページを描画しない
    expect(document.querySelectorAll('[data-page-number]').length).toBe(0)
  })

  it('プレビューモードで読み込み失敗時にエラー表示する', async () => {
    mockPdfConfig.loadError = new Error('PDF decode failed')
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<PdfViewer {...defaultProps} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('読み込みに失敗しました')).toBeInTheDocument()
    })

    expect(consoleSpy).toHaveBeenCalledWith('PDF の読み込みに失敗しました', expect.any(Error))
  })

  // --- preview モードの contain 表示（縦長PDFが見切れないようコンテナ内に収める） ---

  it('preview モードでは Page に onLoadSuccess が渡されアスペクト比が取得可能になる', async () => {
    render(<PdfViewer {...defaultProps} currentPage={1} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-page')).toBeInTheDocument()
      expect(mockPdfConfig.pageEffectDonePages.size).toBe(1)
    })

    // Page の onLoadSuccess が呼ばれ、アスペクト比が取得されている
    expect(mockPdfConfig.pageLoadSuccessSpy).toHaveBeenCalled()
  })

  // --- AnnotationLayer（PDF内のリンクアノテーションをクリック可能にするレイヤー） ---

  it('フルモードでは表示ウィンドウ内のページで AnnotationLayer が有効になる', async () => {
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getAllByTestId('pdf-page')).toHaveLength(5)
    })

    // 初期アンカーはページ 1 ＝ ウィンドウ（±2）は 1〜3。範囲外（4〜5）は
    // リンクも見えないため AnnotationLayer を持たない（issue #1227）
    const latest = latestPagePropsByNumber()
    for (const page of [1, 2, 3]) {
      expect(latest.get(page)?.renderAnnotationLayer).toBe(true)
    }
    for (const page of [4, 5]) {
      expect(latest.get(page)?.renderAnnotationLayer).toBe(false)
    }
  })

  it('プレビューモードでは AnnotationLayer が無効（タップナビゲーションとの競合回避のため）', async () => {
    render(<PdfViewer {...defaultProps} currentPage={1} totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-page')).toBeInTheDocument()
    })

    // preview モードでは renderAnnotationLayer={false} が渡される
    expect(mockPdfConfig.pageProps.length).toBeGreaterThanOrEqual(1)
    for (const props of mockPdfConfig.pageProps) {
      expect(props.renderAnnotationLayer).toBe(false)
    }
  })

  // --- ページ仮想化（issue #1227: 表示ウィンドウのみ canvas 描画しメモリを定数化する） ---

  describe('フルモードのページ仮想化', () => {
    const ioEntry = (target: Element, ratio: number) =>
      ({
        target,
        isIntersecting: ratio > 0,
        intersectionRatio: ratio,
        boundingClientRect: {} as DOMRectReadOnly,
        intersectionRect: {} as DOMRectReadOnly,
        rootBounds: null,
        time: 0,
      }) as IntersectionObserverEntry

    it('IO 初回配信前は初期アンカー±2だけ canvas 描画し、範囲外は renderMode="none" にする', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      const latest = latestPagePropsByNumber()
      // 初期アンカー＝ページ 1。ウィンドウは 1〜3
      for (const page of [1, 2, 3]) {
        expect(latest.get(page)?.renderMode).toBeUndefined()
      }
      // 範囲外は canvas を持たない（renderMode="none"）
      for (const page of [4, 5]) {
        expect(latest.get(page)?.renderMode).toBe('none')
      }
    })

    it('IO が複数ページを同時に可視と報告した場合は全可視ページと前後を canvas 描画する', async () => {
      mockPdfConfig.numPages = 8
      render(<PdfViewer {...defaultProps} mode="full" totalPages={8} />, {
        wrapper: Wrapper,
      })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(8)
      })

      // 低倍率などで複数ページが同時に交差しても、先頭ページ±2だけに縮退せず、
      // IntersectionObserver が可視と報告したページ1〜5をすべて描画する。
      const visiblePages = [1, 2, 3, 4, 5].map(
        (page) => document.querySelector(`[data-page-number="${page}"]`)!
      )
      act(() => {
        ioCallback!(
          visiblePages.map((page) => ioEntry(page, 1)),
          {} as IntersectionObserver
        )
      })

      await waitFor(() => {
        const latest = latestPagePropsByNumber()
        // 可視ページ1〜5に加え、後方overscanの6〜7も先読みする
        for (const page of [1, 2, 3, 4, 5, 6, 7]) {
          expect(latest.get(page)?.renderMode).toBeUndefined()
        }
        expect(latest.get(8)?.renderMode).toBe('none')
      })
    })

    it('範囲外のページも textLayer を維持する（ブラウザ内検索が資料全体に効くため）', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      const latest = latestPagePropsByNumber()
      for (const page of [1, 2, 3, 4, 5]) {
        expect(latest.get(page)?.renderTextLayer).toBe(true)
      }
    })

    it('全ページの Page ルートへラッパ実寸に追随する寸法クラスを渡す（canvas なしでも textLayer の土台を保つ）', async () => {
      // react-pdf の Page ルート div は明示寸法を持たず実高さを canvas が作るため、
      // renderMode="none" のページでは高さ 0 に潰れる（issue #1227 の実測）。
      // ラッパ実寸へ追随させるクラスを Page に渡し、textLayer の座標系の土台を保証する。
      // jsdom はレイアウトを計算しないため、ここでは寸法クラスが黙って外されないことだけを固定する
      // （実レイアウトは実ブラウザで検証済み）。
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      const latest = latestPagePropsByNumber()
      for (const page of [1, 2, 3, 4, 5]) {
        expect(latest.get(page)?.className).toContain('h-full')
        expect(latest.get(page)?.className).toContain('w-full')
      }
    })

    it('全ラッパに事前確定した高さを与える（範囲外ページの領域とスクロールバー長の維持）', async () => {
      // ページ 2 だけ横長（800x400）＝ページごとに寸法が異なる資料を模擬。
      // 単一の pageAspect でなく各ページの getViewport から高さを出すことを固定する
      mockPdfConfig.pageDimsFor = new Map([[2, { width: 800, height: 400 }]])
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      // pageWidth=800（コンテナ幅 800 × zoom 1.0）に対し height = width * (h/w)
      const wrapper2 = document.querySelector('[data-page-number="2"]') as HTMLElement
      expect(wrapper2.style.height).toBe('400px')
      const wrapper3 = document.querySelector('[data-page-number="3"]') as HTMLElement
      expect(wrapper3.style.height).toBe('1200px')
    })

    it('IO の観測で現在ページが動くと canvas ウィンドウが追随する', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      // ページ 5 が最も見えている観測を配信 → アンカーが 5 に移動
      const page5 = document.querySelector('[data-page-number="5"]')!
      act(() => {
        ioCallback!([ioEntry(page5, 0.9)], {} as IntersectionObserver)
      })

      await waitFor(() => {
        const latest = latestPagePropsByNumber()
        // 新ウィンドウは 3〜5。ページ 1〜2 は canvas を落とす
        for (const page of [3, 4, 5]) {
          expect(latest.get(page)?.renderMode).toBeUndefined()
        }
        for (const page of [1, 2]) {
          expect(latest.get(page)?.renderMode).toBe('none')
        }
      })
    })

    it('canvas ウィンドウから外れたページの PDF.js 描画資源を解放する', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(mockPdfConfig.pageCleanupSpies.size).toBe(5)
      })

      const page5 = document.querySelector('[data-page-number="5"]')!
      act(() => {
        ioCallback!([ioEntry(page5, 0.9)], {} as IntersectionObserver)
      })

      await waitFor(() => {
        expect(latestPagePropsByNumber().get(1)?.renderMode).toBe('none')
      })
      // 新ウィンドウ3〜5から外れたページ1〜2だけを解放し、表示中のページ3は維持する
      expect(mockPdfConfig.pageCleanupSpies.get(1)).toHaveBeenCalledTimes(1)
      expect(mockPdfConfig.pageCleanupSpies.get(2)).toHaveBeenCalledTimes(1)
      expect(mockPdfConfig.pageCleanupSpies.get(3)).not.toHaveBeenCalled()
    })

    it('zoom を変えるとラッパ高さが追随する', async () => {
      const { rerender } = render(
        <PdfViewer {...defaultProps} mode="full" totalPages={5} zoom={1.0} />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })
      const wrapper1 = document.querySelector('[data-page-number="1"]') as HTMLElement
      expect(wrapper1.style.height).toBe('1200px')

      rerender(<PdfViewer {...defaultProps} mode="full" totalPages={5} zoom={2.0} />)
      await waitFor(() => {
        const el = document.querySelector('[data-page-number="1"]') as HTMLElement
        // pageWidth 1600 × (1200/800) = 2400
        expect(el.style.height).toBe('2400px')
      })
    })

    it('getPage が失敗したページは成功ページの寸法で高さを与える（高さ 0 の穴を作らない）', async () => {
      mockPdfConfig.getPageErrorFor = [2]
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      // ページ 2 の寸法は取れないが、成功ページ（800x1200）の寸法で代替される
      const wrapper2 = document.querySelector('[data-page-number="2"]') as HTMLElement
      expect(wrapper2.style.height).toBe('1200px')
    })
  })

  // --- initialPage による復元（issue #1211: リロード後も閲覧していたページを保持） ---

  describe('フルモードの initialPage 復元', () => {
    const ioEntry = (target: Element, ratio: number) =>
      ({
        target,
        isIntersecting: ratio > 0,
        intersectionRatio: ratio,
        boundingClientRect: {} as DOMRectReadOnly,
        intersectionRect: {} as DOMRectReadOnly,
        rootBounds: null,
        time: 0,
      }) as IntersectionObserverEntry

    it('initialPage を渡すと対象ページのラッパへ instant スクロールで復元する', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} initialPage={3} />, {
        wrapper: Wrapper,
      })

      await waitForPagesReady(5)

      const target = document.querySelector('[data-page-number="3"]')
      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(scrollIntoViewCalls[0].target).toBe(target)
      // smooth は途中ページの IO を余計に発火させるため instant（auto）を使う
      expect(scrollIntoViewCalls[0].arg).toEqual({ block: 'start', behavior: 'auto' })
    })

    it('保存値が総ページ数を超える場合は最終ページにクランプして復元する', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} initialPage={99} />, {
        wrapper: Wrapper,
      })

      await waitForPagesReady(5)

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(scrollIntoViewCalls[0].target).toBe(document.querySelector('[data-page-number="5"]'))
    })

    it('initialPage 未指定では復元スクロールをせず、IO 観測は最初から通知される（非回帰）', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer {...defaultProps} mode="full" totalPages={5} onPageChange={onPageChange} />,
        { wrapper: Wrapper }
      )

      await waitForPagesReady(5)

      expect(scrollIntoViewCalls).toHaveLength(0)
      const page1 = document.querySelector('[data-page-number="1"]')!
      act(() => {
        ioCallback!([ioEntry(page1, 1)], {} as IntersectionObserver)
      })
      expect(onPageChange).toHaveBeenCalledWith(1)
    })

    it('initialPage=1 は復元せず、IO 観測の通知も抑止しない', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          totalPages={5}
          initialPage={1}
          onPageChange={onPageChange}
        />,
        { wrapper: Wrapper }
      )

      await waitForPagesReady(5)

      expect(scrollIntoViewCalls).toHaveLength(0)
      const page1 = document.querySelector('[data-page-number="1"]')!
      act(() => {
        ioCallback!([ioEntry(page1, 1)], {} as IntersectionObserver)
      })
      expect(onPageChange).toHaveBeenCalledWith(1)
    })

    it('initialPage が整数でない場合は復元せず、IO 観測の通知も抑止しない', async () => {
      // ロードを保留し「マウント直後」の時間窓を作る。非整数が検証で弾かれていれば
      // ガードは最初から立たず、ロード完了前の IO 発火も即座に通知される
      // （「受理したがラッパ不在で偶然スクロールされなかった」経路との区別）。
      mockPdfConfig.deferLoad = true
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          totalPages={5}
          initialPage={2.5}
          onPageChange={onPageChange}
        />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(ioCallback).not.toBeNull()
        // triggerLoad は Document マウント（ioCallback より 1 コミット遅い）の effect で設定される。
        // ioCallback だけを待つと triggerLoad 未設定のまま呼ぶ race になるため両方の確定を待つ。
        expect(typeof mockPdfConfig.triggerLoad).toBe('function')
      })

      const detached = document.createElement('div')
      detached.dataset.pageNumber = '1'
      act(() => {
        ioCallback!([ioEntry(detached, 1)], {} as IntersectionObserver)
      })
      expect(onPageChange).toHaveBeenCalledWith(1)

      act(() => {
        mockPdfConfig.triggerLoad!()
      })
      await waitForPagesReady(5)
      expect(scrollIntoViewCalls).toHaveLength(0)
    })

    it('復元先の可視を IO が観測するまで onPageChange に流さず、観測後は流れる', async () => {
      mockPdfConfig.deferLoad = true
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          totalPages={5}
          initialPage={3}
          onPageChange={onPageChange}
        />,
        { wrapper: Wrapper }
      )

      // IO は Document ロード前から生成されている（ページラッパはまだ無い）
      await waitFor(() => {
        expect(ioCallback).not.toBeNull()
        // triggerLoad は Document マウント（ioCallback より 1 コミット遅い）の effect で設定される。
        // ioCallback だけを待つと triggerLoad 未設定のまま呼ぶ race になるため両方の確定を待つ。
        expect(typeof mockPdfConfig.triggerLoad).toBe('function')
      })

      // ロード前（復元前）に「1 ページ目が最も見えている」観測が届いても通知しない。
      // これが通ると保存済みページが 1 で上書きされ、復元が自壊する（issue #1211）。
      const detached = document.createElement('div')
      detached.dataset.pageNumber = '1'
      act(() => {
        ioCallback!([ioEntry(detached, 1)], {} as IntersectionObserver)
      })
      expect(onPageChange).not.toHaveBeenCalled()

      // ロード完了 → ページ描画 → 復元スクロールが走る
      act(() => {
        mockPdfConfig.triggerLoad!()
      })
      await waitFor(() => {
        expect(scrollIntoViewCalls).toHaveLength(1)
      })
      expect(onPageChange).not.toHaveBeenCalled()

      // スクロール実行後でも、復元先（3）の可視を含まないバッチは通知しない。
      // 実ブラウザではスクロール前に記録された観測（1 ページ目可視）がスクロール後に
      // 配信されることがあり、これを通すと保存済みページが一瞬 1 で上書きされる（実測）。
      const page1 = document.querySelector('[data-page-number="1"]')!
      act(() => {
        ioCallback!([ioEntry(page1, 1)], {} as IntersectionObserver)
      })
      expect(onPageChange).not.toHaveBeenCalled()

      // 復元先の可視を含むバッチでガードが解除され、そのバッチから通知される
      const page3 = document.querySelector('[data-page-number="3"]')!
      act(() => {
        ioCallback!([ioEntry(page1, 0), ioEntry(page3, 0.9)], {} as IntersectionObserver)
      })
      expect(onPageChange).toHaveBeenCalledWith(3)

      // 以降の観測は通常どおり通知される（保存が止まったままにならない）
      const page4 = document.querySelector('[data-page-number="4"]')!
      act(() => {
        ioCallback!([ioEntry(page3, 0), ioEntry(page4, 0.9)], {} as IntersectionObserver)
      })
      expect(onPageChange).toHaveBeenCalledWith(4)
    })

    it('復元先ページは初期描画から canvas ウィンドウの中心になる（復元先の内容が即座に描かれる）', async () => {
      // アンカーの初期値が 1 のままだと、復元スクロール直後に復元先が canvas 無しの
      // 空白で表示され、IO の観測が届いてからようやく描画される（一瞬白紙が見える）。
      // アンカーを復元先で初期化することでこのフラッシュを防ぐ。
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} initialPage={4} />, {
        wrapper: Wrapper,
      })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-page-number]').length).toBe(5)
      })

      const latest = latestPagePropsByNumber()
      // アンカー＝4。ウィンドウは 2〜5（±2 を 1..numPages にクランプ）
      for (const page of [2, 3, 4, 5]) {
        expect(latest.get(page)?.renderMode).toBeUndefined()
      }
      expect(latest.get(1)?.renderMode).toBe('none')
    })

    it('復元中も onLoadSuccess（総ページ数の通知）は抑止されない', async () => {
      const onLoadSuccess = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          totalPages={5}
          initialPage={3}
          onLoadSuccess={onLoadSuccess}
        />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(onLoadSuccess).toHaveBeenCalledWith(5)
      })
    })

    it('復元先の可視を IO が観測するまではコンテナ幅が変わるたびに復元し直し、観測後は復元しない', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} initialPage={3} />, {
        wrapper: Wrapper,
      })
      await waitForPagesReady(5)
      expect(scrollIntoViewCalls).toHaveLength(1)

      resizeContainer(780)

      const page3 = document.querySelector('[data-page-number="3"]')!
      await waitFor(() => expect(scrollIntoViewCalls).toHaveLength(2))
      expect(scrollIntoViewCalls[1].target).toBe(page3)

      act(() => {
        ioCallback!([ioEntry(page3, 0.9)], {} as IntersectionObserver)
      })
      resizeContainer(760)

      await waitFor(() =>
        expect(document.querySelector('[data-page-number="3"]')).toBeInTheDocument()
      )
      expect(scrollIntoViewCalls).toHaveLength(2)
    })

    it('pageWidth（コンテナ幅）が未確定の間は復元スクロールしない', async () => {
      // pageWidth が未確定だとラッパの高さも未確定＝復元先の offsetTop が最終値でない。
      // その状態でスクロールすると幅確定後に上のページが伸びて着地がズレるため、
      // 復元は「numPages・全ページ寸法・pageWidth」の 3 点が揃うまで保留する。
      mockPdfConfig.resizeContentRect = null // ResizeObserver が幅を配信しない＝pageWidth 未確定
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} initialPage={3} />, {
        wrapper: Wrapper,
      })

      await waitForPagesReady(5)

      // ラッパは描画されるが、pageWidth 未確定なので復元は保留される
      expect(scrollIntoViewCalls).toHaveLength(0)
    })
  })

  describe('タブ切替（ウィンドウ再フォーカス）', () => {
    it('再フォーカスで PDF を再フェッチしない（document 再ロードでスクロールが先頭へ戻るのを防ぐ）', async () => {
      render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

      await waitForPagesReady(5)
      expect(globalThis.fetch).toHaveBeenCalledTimes(1)

      // TanStack Query はタブ復帰（focusManager の focused 遷移）で stale なクエリを再フェッチ
      // する。PDF blob は queryKey (URL, revisedAt) に対して不変なので、再フェッチされると
      // 新しい Blob → 新しい object URL → react-pdf の document 再ロード → スクロールが先頭へ
      // 戻り IO が 1 ページ目を保存してしまう（タブ切替のたびに 1 ページ目へ戻る実害。実測）。
      // useSuspenseQuery は staleTime を既定 1 秒に引き上げるため、実際の閲覧（1 秒以上見て
      // からタブを離れる）と同じく stale になるまで待ってから再フォーカスを模擬する。
      try {
        await new Promise((r) => setTimeout(r, 1100))
        act(() => {
          focusManager.setFocused(false)
          focusManager.setFocused(true)
        })
        // 再フェッチは非同期に始まるため、1 tick 待ってから「起きていない」ことを確認する
        await act(async () => {
          await new Promise((r) => setTimeout(r, 50))
        })
        expect(globalThis.fetch).toHaveBeenCalledTimes(1)
      } finally {
        // focusManager はモジュール横断のシングルトンなので必ず既定（実際の visibility 判定）へ戻す
        focusManager.setFocused(undefined)
      }
    })
  })
})
