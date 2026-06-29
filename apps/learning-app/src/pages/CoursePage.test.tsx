import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import CoursePage from './CoursePage'
import { TestApiProvider } from '@/test/api-test-utils'
import { useColabOpenedStore } from '@/features/course'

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

vi.mock('@quri/material-viewer', () => ({
  MaterialPreviewViewer: (props: { url: string; className: string }) => (
    <div data-testid="material-viewer" data-url={props.url} />
  ),
}))

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({
    sendMessage: vi.fn().mockReturnValue('mock-token'),
    stop: vi.fn(),
    selectThread: vi.fn(),
    status: 'idle',
    isLoading: false,
    error: null,
  }),
}))

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

const mockCourse = { slug: 'llm-2026s', title: 'LLM講座 2026 Spring' }

const mockMaterialsWithLink = [
  {
    id: 'mat-pdf',
    title: 'PDF教材',
    document_type: 'file',
    file_type: 'pdf',
    external_url: null,
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
  {
    id: 'mat-link',
    title: 'リンク教材',
    document_type: 'link',
    file_type: null,
    external_url: 'https://example.com/resource',
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

const mockMaterialsWithSkippedLink = [
  ...mockMaterialsWithLink,
  {
    id: 'mat-skipped-link',
    title: 'YouTube 補助動画',
    document_type: 'link',
    file_type: null,
    external_url: 'https://www.youtube.com/watch?v=example',
    indexing_status: 'skipped',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

// 非 HTTP(S) URI を持つ LinkDocument（API は external_url: null で返す）
const mockMaterialsWithDisabledLink = [
  {
    id: 'mat-pdf',
    title: 'PDF教材',
    document_type: 'file',
    file_type: 'pdf',
    external_url: null,
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
  {
    id: 'mat-disabled-link',
    title: '利用不可リンク',
    document_type: 'link',
    file_type: null,
    external_url: null,
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

function renderCoursePage(courseSlug = 'llm-2026s') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/courses/${courseSlug}`]}>
          <Routes>
            <Route path="/courses/:courseSlug" element={<CoursePage />} />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('CoursePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials') return Promise.resolve(mockResponse([]))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('ファイル教材のdescriptionにファイル種別ラベルが表示される', async () => {
    const materialsWithTypes = [
      {
        id: 'mat-pdf',
        title: 'PDF教材',
        document_type: 'file',
        file_type: 'pdf',
        external_url: null,
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
      {
        id: 'mat-link',
        title: 'リンク教材',
        document_type: 'link',
        file_type: null,
        external_url: 'https://example.com/link',
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
    ]
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(materialsWithTypes))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('PDF教材')).toBeInTheDocument()
    })

    expect(screen.getByText('PDF')).toBeInTheDocument()
    expect(screen.getByText('外部リンク')).toBeInTheDocument()
  })

  it('コースタイトルを表示する', async () => {
    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('LLM講座 2026 Spring')).toBeInTheDocument()
    })
  })

  it('LinkDocument クリックで PreviewDialog を開かず外部 URL へのリンクが存在する', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('リンク教材')).toBeInTheDocument()
    })

    // LinkDocument の anchor 要素を取得し、属性を検証する
    const linkAnchor = screen.getByRole('link', { name: /リンク教材/ })
    expect(linkAnchor).toHaveAttribute('href', 'https://example.com/resource')
    expect(linkAnchor).toHaveAttribute('target', '_blank')
    expect(linkAnchor).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('LinkDocument クリック後に PreviewDialog が表示されない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('リンク教材')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('リンク教材'))

    // ダイアログが開かないことを確認
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('indexing_status: skipped の LinkDocument は別タブ anchor を維持しつつ「チャット参照対象外」を表示する', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithSkippedLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('YouTube 補助動画')).toBeInTheDocument()
    })

    const linkAnchor = screen.getByRole('link', { name: /YouTube 補助動画/ })
    expect(linkAnchor).toHaveAttribute('href', 'https://www.youtube.com/watch?v=example')
    expect(linkAnchor).toHaveAttribute('target', '_blank')
    expect(linkAnchor).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText('この資料に対する質問は現在サポートされていません')).toBeInTheDocument()
  })

  it('非 HTTP(S) LinkDocument (external_url: null) はクリック不可カードとして表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithDisabledLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('利用不可リンク')).toBeInTheDocument()
    })

    // anchor ではないことを確認（外部 URL への誘導がない）
    expect(screen.queryByRole('link', { name: /利用不可リンク/ })).not.toBeInTheDocument()

    // 「利用できません」テキストが表示される
    expect(screen.getByText('利用できません')).toBeInTheDocument()

    // クリックしてもダイアログが開かない
    fireEvent.click(screen.getByText('利用不可リンク'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('FileDocument クリックで PreviewDialog が開く', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('PDF教材')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('PDF教材'))

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  describe('Colab 導線', () => {
    beforeEach(() => {
      useColabOpenedStore.setState({ openedMaterialIds: {} })
    })

    const notebookMaterials = [
      {
        id: 'course-mat-nb',
        title: '演習ノートブック',
        document_type: 'file',
        file_type: 'ipynb',
        external_url: null,
        google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
    ]

    it('google_drive_file_id を持つコースのノートブック教材プレビューに「Colab で開く」が表示される', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/materials')
          return Promise.resolve(mockResponse(notebookMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('演習ノートブック')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('演習ノートブック'))

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      })

      const colabLink = screen.getByRole('link', { name: 'Colab で開く' })
      expect(colabLink).toHaveAttribute(
        'href',
        'https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'
      )
      expect(colabLink).toHaveAttribute('target', '_blank')
    })

    it('google_drive_file_id を持たないコース教材プレビューには「Colab で開く」が表示されない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterialsWithLink))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('PDF教材')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('PDF教材'))

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      })

      expect(screen.queryByRole('link', { name: 'Colab で開く' })).not.toBeInTheDocument()
    })
  })

  describe('アナリティクス: chat_message_send', () => {
    it('チャット送信時に画面名つきの chat_message_send (新規スレッド) を送信する', async () => {
      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('LLM講座 2026 Spring')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      fireEvent.change(textarea, { target: { value: 'こんにちは' } })

      const submitButton = screen.getByRole('button', { name: /送信/ })
      fireEvent.click(submitButton)

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'chat_message_send')
      expect(callArgs).toBeDefined()
      expect(callArgs![1]).toEqual({
        screen_name: 'course_detail',
        thread_kind: 'new',
        thread_correlation_id: 'mock-token',
        scope_type: 'course',
        course_slug: 'llm-2026s',
        attached_material_count: 0,
        message_length: 5,
      })
    })

    it('chat_message_send には thread_id が含まれない (新規スレッドは thread_correlation_id のみ)', async () => {
      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('LLM講座 2026 Spring')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      fireEvent.change(textarea, { target: { value: 'テスト' } })
      fireEvent.click(screen.getByRole('button', { name: /送信/ }))

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'chat_message_send')
      const params = callArgs![1] as Record<string, unknown>
      expect(Object.keys(params)).not.toContain('thread_id')
    })
  })

  describe('アナリティクス: material_link_open', () => {
    it('外部リンク教材クリックで material_link_open イベントを送信する', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterialsWithLink))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('リンク教材')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('link', { name: /リンク教材/ }))

      expect(mockTrackEvent).toHaveBeenCalledWith('material_link_open', {
        screen_name: 'course_detail',
        material_id: 'mat-link',
        material_title: 'リンク教材',
        course_slug: 'llm-2026s',
        document_type: 'link',
      })
    })

    it('外部 URL はイベントパラメータに含まれない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterialsWithLink))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      await waitFor(() => {
        expect(screen.getByText('リンク教材')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('link', { name: /リンク教材/ }))

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'material_link_open')
      expect(callArgs).toBeDefined()
      const params = callArgs![1] as Record<string, unknown>
      // 外部 URL が含まれていないことを確認
      expect(Object.keys(params)).not.toContain('external_url')
      expect(Object.keys(params)).not.toContain('url')
    })
  })
})
