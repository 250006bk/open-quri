import { Suspense } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { NotebookViewer } from './NotebookViewer'

const VALID_NOTEBOOK = {
  cells: [
    {
      cell_type: 'markdown',
      source: ['# Hello'],
      metadata: {},
    },
    {
      cell_type: 'code',
      source: ['print("hello")'],
      metadata: {},
      outputs: [{ output_type: 'stream', text: ['hello\n'] }],
    },
  ],
  metadata: {},
  nbformat: 4,
  nbformat_minor: 0,
}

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

describe('NotebookViewer', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ipynb JSON を取得してレンダリングする', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(VALID_NOTEBOOK), { status: 200 })
    )

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument()
    })
  })

  it('読み込み中に Suspense fallback を表示する', () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    expect(screen.getByText('読み込み中...')).toBeInTheDocument()
  })

  it('fetch 失敗時に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })

  it('HTTP エラー時に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Not Found', { status: 404 }))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })

  it('不正な JSON 形式の場合に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'not a notebook' }), {
        status: 200,
      })
    )

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })
})
