import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import MaterialPage from './MaterialPage'
import { TestApiProvider } from '@/test/api-test-utils'
import { stubMatchMedia } from '@/test/matchMedia'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({
    sendMessage: vi.fn().mockReturnValue('mock-request-token'),
    stop: vi.fn(),
    selectThread: vi.fn(),
    status: 'idle',
    isLoading: false,
    error: null,
  }),
}))

vi.mock('@quri/material-viewer', async () => {
  const React = await import('react')
  const MaterialFullViewer = ({
    url,
    currentPage,
    onLoadSuccess,
    tapNavigation,
  }: {
    url: string
    currentPage?: number
    onLoadSuccess?: (numPages: number) => void
    tapNavigation?: boolean
  }) => {
    const [localTotal, setLocalTotal] = React.useState<number | undefined>(undefined)
    const isNotebook = url.endsWith('.ipynb')
    if (isNotebook) {
      return React.createElement('div', { 'data-testid': 'notebook-viewer' })
    }
    return React.createElement(
      'div',
      {
        'data-testid': 'pdf-viewer',
        'data-page': currentPage,
        // 親（MaterialPage）が tapNavigation をどう解決して渡したかを検証可能にする
        'data-tap-navigation': String(tapNavigation),
      },
      React.createElement(
        'button',
        {
          onClick: () => {
            setLocalTotal(10)
            onLoadSuccess?.(10)
          },
        },
        'load'
      ),
      React.createElement(
        'span',
        { 'data-testid': 'page-info' },
        `${currentPage} / ${localTotal ?? ''}`
      )
    )
  }
  return { MaterialFullViewer }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

const mockMaterial = {
  id: 'llm-2026s-lecture-01-mat-1',
  title: '講義スライド',
  document_type: 'file',
  content_url: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
  page_count: 38,
  indexing_status: 'completed',
  revised_at: '2026-03-01T10:00:00+09:00',
  course_slug: 'llm-2026s',
  course_title: 'LLM講座 2026 Spring',
  lecture_slug: 'lecture-01',
  lecture_title: '第1回 大規模言語モデルの基礎',
  source_label: null,
  visible: true,
  downloadable: true,
}

function renderMaterialPage(courseSlug = 'llm-2026s', materialId = 'llm-2026s-lecture-01-mat-1') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/courses/${courseSlug}/materials/${materialId}`]}>
          <Routes>
            <Route path="/courses/:courseSlug/materials/:materialId" element={<MaterialPage />} />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('MaterialPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    mockTrackEvent.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}') return Promise.resolve(mockResponse(mockMaterial))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('content_url を持つ教材で PDF ビューアを表示する', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })
  })

  it('onLoadSuccess でページ数が設定された後にページナビゲーションが機能する', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    // トリガー: load ボタンで onLoadSuccess を呼び、totalPages を設定する
    fireEvent.click(screen.getByText('load'))

    await waitFor(() => {
      expect(screen.getByTestId('page-info')).toHaveTextContent('1 / 10')
    })
  })

  it('downloadable: true の教材でページ読み込み後にダウンロードボタンが表示される', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    // ページ数を設定して headerActions を表示させる
    fireEvent.click(screen.getByText('load'))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'ダウンロード' })).toBeInTheDocument()
    })
  })

  it('downloadable: false の教材ではダウンロードボタンが表示されない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(mockResponse({ ...mockMaterial, downloadable: false }))
      return Promise.resolve(mockResponse(null))
    })

    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('load'))

    await waitFor(() => {
      // ページナビが表示されていることを確認してからダウンロードボタンの不在を確認
      expect(screen.getByLabelText('前のページ')).toBeInTheDocument()
    })

    expect(screen.queryByRole('link', { name: 'ダウンロード' })).not.toBeInTheDocument()
  })

  it('ダウンロードボタンの href が content_url を指している', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('load'))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'ダウンロード' })).toBeInTheDocument()
    })

    const downloadLink = screen.getByRole('link', { name: 'ダウンロード' })
    expect(downloadLink).toHaveAttribute('href', mockMaterial.content_url)
  })

  it('PDF 教材で load 前でも downloadable: true ならダウンロードボタンが表示される', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    // load 前: ページ送りなし、DLボタンあり
    expect(screen.queryByLabelText('前のページ')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ダウンロード' })).toBeInTheDocument()
  })

  it('notebook 教材で downloadable: true のときダウンロードボタンが表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(
          mockResponse({
            ...mockMaterial,
            content_url: 'https://example.com/notebook.ipynb',
            downloadable: true,
          })
        )
      return Promise.resolve(mockResponse(null))
    })

    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('notebook-viewer')).toBeInTheDocument()
    })

    expect(screen.getByRole('link', { name: 'ダウンロード' })).toBeInTheDocument()
    expect(screen.queryByLabelText('前のページ')).not.toBeInTheDocument()
  })

  it('notebook 教材で downloadable: false のときダウンロードボタンが表示されない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(
          mockResponse({
            ...mockMaterial,
            content_url: 'https://example.com/notebook.ipynb',
            downloadable: false,
          })
        )
      return Promise.resolve(mockResponse(null))
    })

    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('notebook-viewer')).toBeInTheDocument()
    })

    expect(screen.queryByRole('link', { name: 'ダウンロード' })).not.toBeInTheDocument()
  })

  it('downloadable: true でも content_url が null ならダウンロードボタンが表示されない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(
          mockResponse({
            ...mockMaterial,
            content_url: null,
            downloadable: true,
          })
        )
      return Promise.resolve(mockResponse(null))
    })

    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByText('利用できないコンテンツです')).toBeInTheDocument()
    })

    expect(screen.queryByRole('link', { name: 'ダウンロード' })).not.toBeInTheDocument()
  })

  describe('タップページ送りの有効化（tapNavigation）', () => {
    it('モバイル（< 1024px）では viewer に tapNavigation=true を渡す', async () => {
      stubMatchMedia(false)
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })

      expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-tap-navigation', 'true')
    })

    it('デスクトップ（>= 1024px）では viewer に tapNavigation=false を渡す', async () => {
      stubMatchMedia(true)
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })

      expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-tap-navigation', 'false')
    })
  })

  describe('アナリティクス: material_view', () => {
    it('content_url がある教材表示時に material_view イベントを送信する', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })

      expect(mockTrackEvent).toHaveBeenCalledWith('material_view', {
        screen_name: 'material_detail',
        material_id: mockMaterial.id,
        material_title: mockMaterial.title,
        course_slug: mockMaterial.course_slug,
        lecture_slug: mockMaterial.lecture_slug,
        document_type: 'file',
      })
    })

    it('React 再レンダーが発生しても material_view は1回のみ送信される', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })

      // ページ送りボタンクリックで再レンダーを発生させる
      fireEvent.click(screen.getByText('load'))

      await waitFor(() => {
        expect(screen.getByTestId('page-info')).toHaveTextContent('1 / 10')
      })

      // material_view が1回だけ呼ばれていることを確認
      const materialViewCalls = mockTrackEvent.mock.calls.filter(
        ([eventName]) => eventName === 'material_view'
      )
      expect(materialViewCalls).toHaveLength(1)
    })

    it('content_url が null の場合は material_view を送信しない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/materials/{material_id}')
          return Promise.resolve(mockResponse({ ...mockMaterial, content_url: null }))
        return Promise.resolve(mockResponse(null))
      })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByText('利用できないコンテンツです')).toBeInTheDocument()
      })

      expect(mockTrackEvent).not.toHaveBeenCalledWith('material_view', expect.anything())
    })
  })
})
