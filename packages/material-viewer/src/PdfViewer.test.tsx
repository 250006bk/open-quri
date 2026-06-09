import React, { Suspense } from 'react'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { PdfViewer } from './PdfViewer'

beforeAll(() => {
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

type MockDocumentProps = {
  onLoadSuccess?: (result: { numPages: number }) => void
  children?: React.ReactNode
  [key: string]: unknown
}

type MockPageProps = {
  pageNumber?: number
  [key: string]: unknown
}

vi.mock('react-pdf', () => ({
  Document: ({ onLoadSuccess, children, ...props }: MockDocumentProps) => {
    React.useEffect(() => {
      onLoadSuccess?.({ numPages: 5 })
    }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div data-testid="pdf-document" {...(props as Record<string, unknown>)}>
        {children}
      </div>
    )
  },
  Page: ({ pageNumber, ...props }: MockPageProps) => (
    <div data-testid="pdf-page" data-page={pageNumber} {...(props as Record<string, unknown>)} />
  ),
  pdfjs: { GlobalWorkerOptions: { workerSrc: '' } },
}))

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
  totalPages: 5,
  onPageChange: vi.fn(),
}

describe('PdfViewer', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new ArrayBuffer(8), { status: 200 })
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('プレビューモードでページコントロールとページインジケータを表示する', async () => {
    render(<PdfViewer {...defaultProps} />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    expect(screen.getByText('1 / 5')).toBeInTheDocument()
  })

  it('プレビューモードで前/次ボタンを押すと onPageChange が呼ばれる', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByLabelText('前のページ'))
    expect(onPageChange).toHaveBeenCalledWith(2)

    fireEvent.click(screen.getByLabelText('次のページ'))
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('プレビューモードで1ページ目は前へボタンが無効になる', async () => {
    render(<PdfViewer {...defaultProps} currentPage={1} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('前のページ')).toBeDisabled()
  })

  it('プレビューモードで最終ページは次へボタンが無効になる', async () => {
    render(<PdfViewer {...defaultProps} currentPage={5} totalPages={5} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('次のページ')).toBeDisabled()
  })

  it('←キーで前のページに移動する', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('→キーで次のページに移動する', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('1ページ目で←キーを押しても onPageChange が呼ばれない', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} currentPage={1} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('最終ページで→キーを押しても onPageChange が呼ばれない', async () => {
    const onPageChange = vi.fn()
    render(
      <PdfViewer {...defaultProps} currentPage={5} totalPages={5} onPageChange={onPageChange} />,
      { wrapper: Wrapper }
    )

    await waitFor(() => {
      expect(screen.getByLabelText('次のページ')).toBeInTheDocument()
    })

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('テキスト入力中は矢印キーでページ移動しない', async () => {
    const onPageChange = vi.fn()
    render(<PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)
    fireEvent.keyDown(textarea, { key: 'ArrowLeft' })
    fireEvent.keyDown(textarea, { key: 'ArrowRight' })
    expect(onPageChange).not.toHaveBeenCalled()
    document.body.removeChild(textarea)
  })

  it('フルモードではページコントロールを表示しない', async () => {
    render(<PdfViewer {...defaultProps} mode="full" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
    })

    expect(screen.queryByLabelText('前のページ')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('次のページ')).not.toBeInTheDocument()
  })

  it('ドキュメントロード成功時に onLoadSuccess を numPages と共に呼ぶ', async () => {
    const onLoadSuccess = vi.fn()
    render(<PdfViewer {...defaultProps} onLoadSuccess={onLoadSuccess} />, {
      wrapper: Wrapper,
    })

    await waitFor(() => {
      expect(onLoadSuccess).toHaveBeenCalledWith(5)
    })
  })

  describe('タップによるページ送り（tapNavigation）', () => {
    it('フルモードで右側タップ領域を押すと次のページに移動する', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          currentPage={3}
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

    it('フルモードで左側タップ領域を押すと前のページに移動する', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          currentPage={3}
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

    it('1ページ目では左側タップ領域が無効化される', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          currentPage={1}
          onPageChange={onPageChange}
          tapNavigation
        />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(screen.getByLabelText('前のページへ移動')).toBeInTheDocument()
      })

      expect(screen.getByLabelText('前のページへ移動')).toBeDisabled()
      fireEvent.click(screen.getByLabelText('前のページへ移動'))
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('最終ページでは右側タップ領域が無効化される', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer
          {...defaultProps}
          mode="full"
          currentPage={5}
          totalPages={5}
          onPageChange={onPageChange}
          tapNavigation
        />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(screen.getByLabelText('次のページへ移動')).toBeInTheDocument()
      })

      expect(screen.getByLabelText('次のページへ移動')).toBeDisabled()
      fireEvent.click(screen.getByLabelText('次のページへ移動'))
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('tapNavigation を渡さない場合はタップ領域を表示しない', async () => {
      render(<PdfViewer {...defaultProps} mode="full" />, { wrapper: Wrapper })

      await waitFor(() => {
        expect(screen.getByTestId('pdf-document')).toBeInTheDocument()
      })

      expect(screen.queryByLabelText('前のページへ移動')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('次のページへ移動')).not.toBeInTheDocument()
    })

    it('タップ送りのクリックは親要素へ伝播しない（操作UIトグルの誤発火を防ぐ）', async () => {
      const onPageChange = vi.fn()
      const onParentClick = vi.fn()
      render(
        <div onClick={onParentClick}>
          <PdfViewer
            {...defaultProps}
            mode="full"
            currentPage={3}
            onPageChange={onPageChange}
            tapNavigation
          />
        </div>,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(screen.getByLabelText('次のページへ移動')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByLabelText('次のページへ移動'))
      expect(onPageChange).toHaveBeenCalledWith(4)
      expect(onParentClick).not.toHaveBeenCalled()
    })
  })

  describe('プレビューモードのタップ送り（tapNavigation）', () => {
    it('プレビューモードで右側タップ領域を押すと次のページに移動する', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} tapNavigation />,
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
        <PdfViewer {...defaultProps} currentPage={3} onPageChange={onPageChange} tapNavigation />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(screen.getByLabelText('前のページへ移動')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByLabelText('前のページへ移動'))
      expect(onPageChange).toHaveBeenCalledWith(2)
    })

    it('プレビューモードの1ページ目では左側タップ領域が無効化される', async () => {
      const onPageChange = vi.fn()
      render(
        <PdfViewer {...defaultProps} currentPage={1} onPageChange={onPageChange} tapNavigation />,
        { wrapper: Wrapper }
      )

      await waitFor(() => {
        expect(screen.getByLabelText('前のページへ移動')).toBeInTheDocument()
      })

      expect(screen.getByLabelText('前のページへ移動')).toBeDisabled()
      fireEvent.click(screen.getByLabelText('前のページへ移動'))
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('プレビューモードで tapNavigation を渡さない場合はタップ領域を表示しない', async () => {
      render(<PdfViewer {...defaultProps} />, { wrapper: Wrapper })

      // 既存の前/次ボタンは表示されるが、タップ領域は表示されない
      await waitFor(() => {
        expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
      })

      expect(screen.queryByLabelText('前のページへ移動')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('次のページへ移動')).not.toBeInTheDocument()
    })
  })
})
