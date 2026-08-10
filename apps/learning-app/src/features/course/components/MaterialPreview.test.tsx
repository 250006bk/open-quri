import { Suspense } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { components } from '@quri/contracts/types'
import { MaterialPreview } from './MaterialPreview'
import { TestApiProvider } from '@/test/api-test-utils'
import { stubMatchMedia } from '@/test/matchMedia'

type MaterialDetail = components['schemas']['MaterialDetail']

const mockApiGet = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

vi.mock('@quri/material-viewer', () => ({
  MaterialPreviewViewer: (props: { url: string; className: string; tapNavigation?: boolean }) => (
    <div
      data-testid="material-viewer"
      data-url={props.url}
      data-classname={props.className}
      // 親（MaterialPreview）が tapNavigation をどう解決して渡したかを検証可能にする
      data-tap-navigation={String(props.tapNavigation)}
    />
  ),
}))

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

const FILE_MATERIAL_FIXTURE: MaterialDetail = {
  id: 'mat-001',
  title: 'テスト教材',
  document_type: 'file',
  indexing_status: 'indexed',
  revised_at: '2026-04-01T00:00:00Z',
  visible: true,
  downloadable: false,
  source_uri: 's3://bucket/key.pdf',
  course_slug: 'ml-101',
  lecture_slug: null,
  content_url: 'https://example.com/preview.pdf',
  content_url_expires_in: 3600,
}

function renderPreview() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <Suspense fallback={null}>
          <MaterialPreview materialId={FILE_MATERIAL_FIXTURE.id} />
        </Suspense>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('MaterialPreview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
  })

  it('content_url が返ったときに preview viewer を描画する', async () => {
    mockApiGet.mockResolvedValue(mockResponse(FILE_MATERIAL_FIXTURE))

    renderPreview()

    const viewer = await screen.findByTestId('material-viewer')
    expect(viewer).toHaveAttribute('data-url', FILE_MATERIAL_FIXTURE.content_url)
    // className 経由で高さ class が viewer に渡る契約を検証する（具体的な class 値は assert しない）
    expect(viewer.getAttribute('data-classname')).toBeTruthy()
  })

  it('content_url が null のときは「利用できないコンテンツです」を表示する', async () => {
    mockApiGet.mockResolvedValue(
      mockResponse({
        ...FILE_MATERIAL_FIXTURE,
        indexing_status: 'pending',
        source_uri: null,
        course_slug: null,
        content_url: null,
        content_url_expires_in: null,
      })
    )

    renderPreview()

    expect(await screen.findByText('利用できないコンテンツです')).toBeInTheDocument()
    expect(screen.queryByTestId('material-viewer')).not.toBeInTheDocument()
  })

  describe('タップページ送りの有効化（tapNavigation）', () => {
    it('モバイル（< 1024px）では viewer に tapNavigation=true を渡す', async () => {
      stubMatchMedia(false)
      mockApiGet.mockResolvedValue(mockResponse(FILE_MATERIAL_FIXTURE))

      renderPreview()

      const viewer = await screen.findByTestId('material-viewer')
      expect(viewer).toHaveAttribute('data-tap-navigation', 'true')
    })

    it('デスクトップ（>= 1024px）では viewer に tapNavigation=false を渡す', async () => {
      stubMatchMedia(true)
      mockApiGet.mockResolvedValue(mockResponse(FILE_MATERIAL_FIXTURE))

      renderPreview()

      const viewer = await screen.findByTestId('material-viewer')
      expect(viewer).toHaveAttribute('data-tap-navigation', 'false')
    })
  })
})
