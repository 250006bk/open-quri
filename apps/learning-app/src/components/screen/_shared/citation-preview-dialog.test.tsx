import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CitationPreviewDialog } from './citation-preview-dialog'
import { TestApiProvider } from '@/test/api-test-utils'
import { stubMatchMedia } from '@/test/matchMedia'

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: { GET: (...args: unknown[]) => mockApiGet(...args) },
}))

vi.mock('@quri/material-viewer', () => ({
  MaterialPreviewViewer: (props: { url: string; initialPage?: number }) => (
    <div data-testid="material-viewer" data-url={props.url} data-page={props.initialPage} />
  ),
}))

function renderDialog(source: React.ComponentProps<typeof CitationPreviewDialog>['source']) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <CitationPreviewDialog source={source} onClose={vi.fn()} />
      </TestApiProvider>
    </QueryClientProvider>
  )
}

const source = {
  title: 'Slides',
  excerpt: '抜粋',
  materialId: 'mat-1',
  documentId: 'doc-en',
  documentLocale: 'en',
  pageNumber: 3,
}

describe('CitationPreviewDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    stubMatchMedia(true)
    // 表示言語を切り替えても、回答が参照した版・箇所を開くことを確かめたいので、
    // 呼び出しごとに「別言語の版を返す通常閲覧」を用意しておく。
    mockApiGet.mockImplementation((path: string) => {
      if (path === '/v1/materials/{material_id}') {
        return Promise.resolve({
          data: { content_url: 'https://example.com/ja.pdf', revised_at: '2026-03-01T00:00:00Z' },
          error: undefined,
          response: new Response(null, { status: 200 }),
        })
      }
      return Promise.resolve({
        data: { content_url: 'https://example.com/en.pdf', revised_at: '2026-04-01T00:00:00Z' },
        error: undefined,
        response: new Response(null, { status: 200 }),
      })
    })
  })

  it('引用が固定したドキュメントの、引用された箇所を開く（表示言語の版へ置き換えない）', async () => {
    renderDialog(source)

    const viewer = await screen.findByTestId('material-viewer')
    expect(viewer).toHaveAttribute('data-url', 'https://example.com/en.pdf')
    expect(viewer).toHaveAttribute('data-page', '3')
    expect(screen.getByText('抜粋').closest('blockquote')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('抜粋').closest('blockquote')).toHaveAttribute('lang', 'en')
  })

  it('言語情報のない引用は抜粋の方向を自動判定する', () => {
    renderDialog({ ...source, documentLocale: null })

    const excerpt = screen.getByText('抜粋').closest('blockquote')
    expect(excerpt).toHaveAttribute('dir', 'auto')
    expect(excerpt).toHaveAttribute('lang', '')
  })

  it('アラビア語の引用は documentLocale の言語と方向で表示する', () => {
    renderDialog({
      ...source,
      title: 'ملف English',
      excerpt: 'مقتطف English',
      documentLocale: 'ar',
    })

    const excerpt = screen.getByText('مقتطف English').closest('blockquote')
    expect(excerpt).toHaveAttribute('dir', 'rtl')
    expect(excerpt).toHaveAttribute('lang', 'ar')
    const title = screen.getByText('ملف English')
    expect(title).toHaveAttribute('dir', 'rtl')
    expect(title).toHaveAttribute('lang', 'ar')
    expect(title.closest('bdi')).toBeNull()
  })

  it('引用元のドキュメントが削除されていれば、チャットは残したまま利用不可を案内する', async () => {
    mockApiGet.mockResolvedValue({
      data: undefined,
      error: { detail: '教材が見つかりません', status: 404, error_code: 'document_not_found' },
      response: new Response(null, { status: 404 }),
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})

    renderDialog(source)

    expect(await screen.findByText('この教材は利用できなくなりました')).toBeInTheDocument()
    expect(screen.queryByTestId('material-viewer')).not.toBeInTheDocument()
    // 他のドキュメントへの導線は出さない
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('通信失敗は利用不可ではなく読み込み失敗として案内する', async () => {
    mockApiGet.mockRejectedValue(new TypeError('Failed to fetch'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    renderDialog(source)

    expect(await screen.findByText('教材を読み込めませんでした')).toBeInTheDocument()
  })
})
