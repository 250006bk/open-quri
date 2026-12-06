import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import CoursePage from './CoursePage'
import { TestApiProvider } from '@/test/api-test-utils'
import { applyLocale } from '@/lib/i18n'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()

function MaterialPageProbe() {
  const { courseSlug, materialId } = useParams<{
    courseSlug: string
    materialId: string
  }>()

  return (
    <div data-testid="material-page" data-course-slug={courseSlug} data-material-id={materialId} />
  )
}

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
  },
}))

vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

vi.mock('@/lib/material-cover-refresh', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/material-cover-refresh')>()),
  MATERIAL_COVER_POLL_INTERVAL_MS: 20,
}))

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({
    sendMessage: vi.fn().mockReturnValue('mock-token'),
    stop: vi.fn(),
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
    thumbnail_url: 'https://example.com/course-cover.webp',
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
            <Route
              path="/courses/:courseSlug/materials/:materialId"
              element={<MaterialPageProbe />}
            />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('CoursePage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  beforeEach(() => {
    applyLocale('ja')
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials') return Promise.resolve(mockResponse([]))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('コースと講義一覧の API locale をそれぞれのタイトルに引き継ぐ', async () => {
    applyLocale('ar')
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}')
        return Promise.resolve(
          mockResponse({
            ...mockCourse,
            title: 'Intro to Machine Learning 2026',
            title_locale: 'en',
          })
        )
      if (url === '/v1/courses/{course_slug}/lectures')
        return Promise.resolve(
          mockResponse([
            {
              slug: 'lecture-01',
              title: '2026: أساسيات النماذج اللغوية',
              title_locale: 'ar',
              scheduled_at: null,
            },
          ])
        )
      if (url === '/v1/courses/{course_slug}/materials') return Promise.resolve(mockResponse([]))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    const courseTitle = await screen.findByText('Intro to Machine Learning 2026')
    const lectureTitle = await screen.findByText('2026: أساسيات النماذج اللغوية')
    expect(courseTitle).toHaveAttribute('lang', 'en')
    expect(courseTitle).toHaveAttribute('dir', 'ltr')
    expect(lectureTitle).toHaveAttribute('lang', 'ar')
    expect(lectureTitle).toHaveAttribute('dir', 'rtl')
  })

  it('ファイル教材のdescriptionにファイル種別ラベルが表示される', async () => {
    vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', 'true')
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

    expect(screen.getByRole('img', { name: 'PDF' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '外部リンク' })).toBeInTheDocument()
    expect(screen.queryByText(/改訂/)).not.toBeInTheDocument()
  })

  it('表示設定がオンの教材だけ、選択されたドキュメントの改訂日時を time 要素で表示する', async () => {
    const materials = [
      {
        id: 'mat-shown',
        title: '日時を表示する教材',
        document_type: 'file',
        file_type: 'pdf',
        external_url: null,
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
        revision_date_display_enabled: true,
        document: {
          id: 'doc-ja',
          locale: 'ja',
          title: '日時を表示する教材',
          indexing_status: 'indexed',
          revised_at: '2026-12-06T14:30:00+09:00',
        },
      },
      {
        id: 'mat-hidden',
        title: '日時を表示しない教材',
        document_type: 'file',
        file_type: 'pdf',
        external_url: null,
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
    ]
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials')
        return Promise.resolve(mockResponse(materials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    const { container } = renderCoursePage()

    await screen.findByText('日時を表示しない教材')
    const times = container.querySelectorAll('time')
    expect(times).toHaveLength(1)
    expect(times[0]).toHaveAttribute('datetime', '2026-12-06T14:30:00+09:00')
  })

  describe('提供終了したコース', () => {
    it('closes_at が過去なら提供終了の案内を表示する', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}')
          return Promise.resolve(mockResponse({ ...mockCourse, closes_at: '2020-01-01T00:00:00Z' }))
        if (url === '/v1/courses/{course_slug}/materials') return Promise.resolve(mockResponse([]))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      expect(await screen.findByRole('status')).toHaveTextContent('このコースの提供は終了しました')
      expect(screen.getByText('提供終了のため、教材は表示されません。')).toBeInTheDocument()
    })

    it.each([
      { label: 'null', closesAt: null },
      { label: '未来', closesAt: '2999-01-01T00:00:00Z' },
    ])('closes_at が $label なら案内を表示しない', async ({ closesAt }) => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}')
          return Promise.resolve(mockResponse({ ...mockCourse, closes_at: closesAt }))
        if (url === '/v1/courses/{course_slug}/materials') return Promise.resolve(mockResponse([]))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderCoursePage()

      expect(await screen.findByText('LLM講座 2026 Spring')).toBeInTheDocument()
      expect(screen.queryByRole('status')).toBeNull()
    })
  })

  it('同じ教材データを表示したまま locale 切替後に description の翻訳を更新する', async () => {
    vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', 'true')
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials') {
        return Promise.resolve(
          mockResponse([
            {
              id: 'mat-text',
              title: 'テキスト教材',
              document_type: 'file',
              file_type: 'txt',
              external_url: null,
              indexing_status: 'indexed',
              revised_at: '2026-03-01T10:00:00+09:00',
            },
          ])
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    expect(await screen.findByText('テキスト')).toBeInTheDocument()
    act(() => applyLocale('en'))

    expect(await screen.findByText('Text')).toBeInTheDocument()
  })

  it('コースタイトルを表示する', async () => {
    renderCoursePage()

    await waitFor(() => {
      expect(screen.getByText('LLM講座 2026 Spring')).toBeInTheDocument()
    })
  })

  it.each([
    { flag: 'true', showsCover: true },
    { flag: '', showsCover: false },
  ])(
    'VITE_MATERIAL_CARD_LAYOUT_ENABLED="$flag" のとき PDF 教材の表紙画像を表示するか: $showsCover',
    async ({ flag, showsCover }) => {
      vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', flag)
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
      expect(
        document.querySelector('img[src="https://example.com/course-cover.webp"]') != null
      ).toBe(showsCover)
    }
  )

  it('表紙生成中だけ教材一覧を再取得し、生成完了後の表紙を自動反映する', async () => {
    vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', 'true')
    let materialRequestCount = 0
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials') {
        materialRequestCount += 1
        return Promise.resolve(
          mockResponse([
            {
              ...mockMaterialsWithLink[0],
              indexing_status: materialRequestCount === 1 ? 'processing' : 'indexed',
              thumbnail_url:
                materialRequestCount === 1 ? null : 'https://example.com/generated-cover.webp',
            },
          ])
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()

    await waitFor(() => {
      expect(
        document.querySelector('img[src="https://example.com/generated-cover.webp"]')
      ).toBeInTheDocument()
    })
    expect(materialRequestCount).toBe(2)
  })

  it('表示時に表紙URLが失効していたら教材一覧を1回だけ再取得する', async () => {
    vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', 'true')
    let materialRequestCount = 0
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/materials') {
        materialRequestCount += 1
        const coverVersion = materialRequestCount === 1 ? 'expired' : 'refreshed'
        return Promise.resolve(
          mockResponse(
            ['first', 'second'].map((coverName, index) => ({
              ...mockMaterialsWithLink[0],
              id: `mat-pdf-${index}`,
              title: `PDF教材${index}`,
              thumbnail_url: `https://example.com/${coverVersion}-${coverName}.webp`,
            }))
          )
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderCoursePage()
    await waitFor(() => {
      expect(
        document.querySelector('img[src="https://example.com/expired-first.webp"]')
      ).toBeInTheDocument()
    })
    const expired = document.querySelector('img[src="https://example.com/expired-first.webp"]')

    fireEvent.error(expired!)

    await waitFor(() => {
      expect(
        document.querySelector('img[src="https://example.com/refreshed-first.webp"]')
      ).toBeInTheDocument()
    })
    const refreshed = document.querySelector('img[src="https://example.com/refreshed-second.webp"]')
    expect(materialRequestCount).toBe(2)

    fireEvent.error(refreshed!)
    expect(materialRequestCount).toBe(2)
  })

  it('LinkDocument クリックでダイアログを開かず外部 URL へのリンクが存在する', async () => {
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

  it('LinkDocument クリック後にダイアログが表示されない', async () => {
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

  it('ファイル教材カードをクリックするとプレビューを経由せず教材画面へ遷移する', async () => {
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
      expect(screen.getByTestId('material-page')).toBeInTheDocument()
    })

    expect(screen.getByTestId('material-page')).toHaveAttribute('data-course-slug', 'llm-2026s')
    expect(screen.getByTestId('material-page')).toHaveAttribute('data-material-id', 'mat-pdf')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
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
