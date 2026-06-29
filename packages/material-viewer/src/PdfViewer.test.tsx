import React, { Suspense } from 'react'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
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

beforeAll(() => {
  ;(globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // 常に IntersectionObserver を提供（特化テスト以外は no-op）。
  resetIO()
})

// --- react-pdf mock ---

type MockDocumentProps = {
  onLoadSuccess?: (result: { numPages: number }) => void
  onLoadError?: (error: Error) => void
  children?: React.ReactNode
  [key: string]: unknown
}

type MockPageProps = {
  pageNumber?: number
  onLoadSuccess?: (page: {
    getViewport: (opts: { scale: number }) => { width: number; height: number }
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
  // Page に渡された props を記録する（renderAnnotationLayer の検証に使う）
  pageProps: [] as Array<{ renderAnnotationLayer?: boolean; renderTextLayer?: boolean }>,
  lastOptions: undefined as Record<string, unknown> | undefined,
}

vi.mock('react-pdf', () => ({
  Document: ({ onLoadSuccess, onLoadError, children, options, ...props }: MockDocumentProps) => {
    mockPdfConfig.lastOptions = options as Record<string, unknown> | undefined
    React.useEffect(() => {
      if (mockPdfConfig.loadError) {
        onLoadError?.(mockPdfConfig.loadError)
      } else {
        onLoadSuccess?.({ numPages: mockPdfConfig.numPages })
      }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div data-testid="pdf-document" {...(props as Record<string, unknown>)}>
        {children}
      </div>
    )
  },
  Page: ({ pageNumber, onLoadSuccess, ...props }: MockPageProps) => {
    React.useEffect(() => {
      if (onLoadSuccess) {
        mockPdfConfig.pageLoadSuccessSpy()
        onLoadSuccess({
          getViewport: ({ scale }: { scale: number }) => ({
            width: 800 * scale,
            height: 1200 * scale,
          }),
        })
      }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps
    // Page に渡された props を記録（renderAnnotationLayer の検証に使う）
    mockPdfConfig.pageProps.push({
      renderAnnotationLayer: props.renderAnnotationLayer as boolean | undefined,
      renderTextLayer: props.renderTextLayer as boolean | undefined,
    })
    return <div data-testid="pdf-page" data-page={pageNumber} />
  },
  pdfjs: { GlobalWorkerOptions: { workerSrc: '' } },
}))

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
    mockPdfConfig.pageProps = []
    mockPdfConfig.lastOptions = undefined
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
    })

    // Page の onLoadSuccess が呼ばれ、アスペクト比が取得されている
    expect(mockPdfConfig.pageLoadSuccessSpy).toHaveBeenCalled()
  })

  // --- AnnotationLayer（PDF内のリンクアノテーションをクリック可能にするレイヤー） ---

  it('フルモードでは AnnotationLayer が有効（renderAnnotationLayer が false でない）', async () => {
    render(<PdfViewer {...defaultProps} mode="full" totalPages={5} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getAllByTestId('pdf-page')).toHaveLength(5)
    })

    // Page の mock が記録した renderAnnotationLayer の値を検証する。
    // 全ページで renderAnnotationLayer が true（false でない）ことを確認。
    expect(mockPdfConfig.pageProps.length).toBeGreaterThanOrEqual(5)
    for (const props of mockPdfConfig.pageProps) {
      expect(props.renderAnnotationLayer).toBe(true)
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
})
