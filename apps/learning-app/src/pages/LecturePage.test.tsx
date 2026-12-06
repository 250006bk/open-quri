import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import LecturePage from './LecturePage'
import { TestApiProvider } from '@/test/api-test-utils'

const mockApiGet = vi.fn()
const mockTrackEvent = vi.fn()
const mockCreateZipArchive = vi.fn()

vi.mock('@/lib/createZipArchive', () => ({
  createZipArchive: (...args: unknown[]) => mockCreateZipArchive(...args),
}))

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

// barrel は pdfjs を引き込み DOMMatrix の無い jsdom で落ちるため、使う hook だけ submodule から通す
vi.mock('@/features/course', async () => {
  const { useMaterialDownloadQueue } =
    await import('@/features/course/hooks/useMaterialDownloadQueue')
  return { useMaterialDownloadQueue }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

const mockCourse = {
  slug: 'llm-2026s',
  title: 'LLM講座 2026 Spring',
  start_date: '2026-04-01',
  instructor_question_enabled: false,
  quiz_disabled: false,
  instructor_question_window_days: null,
}
const mockLecture = {
  slug: 'lecture-01',
  title: '第1回 大規模言語モデルの基礎',
  scheduled_at: '2026-04-08T10:00:00+09:00',
  topics: [],
  is_quiz_available: true,
}
const mockMaterials = [
  {
    id: 'mat-1',
    title: 'スライド',
    document_type: 'file',
    file_type: 'pdf',
    thumbnail_url: 'https://example.com/lecture-cover.webp',
    external_url: null,
    content_url: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
  {
    id: 'mat-2',
    title: '参考資料',
    document_type: 'link',
    file_type: null,
    external_url: 'https://example.com/ref',
    content_url: null,
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

// チャット参照対象外の LinkDocument（HTTP(S) URL あり、indexing_status: 'skipped'）
const mockMaterialsWithSkippedLink = [
  {
    id: 'mat-1',
    title: 'スライド',
    document_type: 'file',
    file_type: 'pdf',
    external_url: null,
    content_url: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
  {
    id: 'mat-skipped-link',
    title: 'YouTube 補助動画',
    document_type: 'link',
    file_type: null,
    external_url: 'https://www.youtube.com/watch?v=example',
    content_url: null,
    indexing_status: 'skipped',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

// 非 HTTP(S) URI を持つ LinkDocument（API は external_url: null で返す）
const mockMaterialsWithDisabledLink = [
  {
    id: 'mat-1',
    title: 'スライド',
    document_type: 'file',
    file_type: 'pdf',
    external_url: null,
    content_url: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
  {
    id: 'mat-disabled',
    title: '利用不可リンク',
    document_type: 'link',
    file_type: null,
    external_url: null,
    content_url: null,
    indexing_status: 'indexed',
    revised_at: '2026-03-01T10:00:00+09:00',
  },
]

const mockMaterialDetail = {
  id: 'mat-1',
  title: 'スライド',
  document_type: 'file',
  content_url: 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf',
  indexing_status: 'indexed',
  revised_at: '2026-03-01T10:00:00+09:00',
  course_slug: 'llm-2026s',
  course_title: 'LLM講座 2026 Spring',
  lecture_slug: 'lecture-01',
  lecture_title: '第1回 大規模言語モデルの基礎',
  source_label: null,
}

function renderLecturePage(courseSlug = 'llm-2026s', lectureSlug = 'lecture-01') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/courses/${courseSlug}/lectures/${lectureSlug}`]}>
          <Routes>
            <Route path="/courses/:courseSlug/lectures/:lectureSlug" element={<LecturePage />} />
            <Route
              path="/courses/:courseSlug/materials/:materialId"
              element={<MaterialPageProbe />}
            />
            <Route
              path="/courses/:courseSlug/lectures/:lectureSlug/quiz"
              element={<div data-testid="quiz-page">quiz page</div>}
            />
          </Routes>
        </MemoryRouter>
      </TestApiProvider>
    </QueryClientProvider>
  )
}

describe('LecturePage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mockTrackEvent.mockReset()
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('API が選んだ講義 locale を URL 先頭の本文にも適用する', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(
          mockResponse({
            ...mockLecture,
            title: 'https://example.com — هندسة بنية المحول',
            title_locale: 'ar',
          })
        )
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse([]))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    const title = await screen.findByText('https://example.com — هندسة بنية المحول')
    expect(title).toHaveAttribute('lang', 'ar')
    expect(title).toHaveAttribute('dir', 'rtl')
  })

  it('講義タイトルと教材一覧を表示する', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
    })

    expect(screen.getByText('スライド')).toBeInTheDocument()
    expect(screen.getByText('参考資料')).toBeInTheDocument()
  })

  it('一括保存は教材全件を1つのZIPとして保存する', async () => {
    const files = [
      { ...mockMaterials[0], downloadable: true },
      { ...mockMaterials[0], id: 'mat-3', title: '演習資料', downloadable: true },
    ]
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url.endsWith('/materials')) return Promise.resolve(mockResponse(files))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()
    await screen.findByText('演習資料')

    expect(screen.getByRole('button', { name: '一括ダウンロード' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'ダウンロード' })).toHaveLength(2)
    for (const button of screen.getAllByRole('button', { name: 'ダウンロード' })) {
      expect(button).not.toHaveAttribute('aria-disabled', 'true')
    }

    const clickedHrefs: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clickedHrefs.push(this.href)
    })
    mockCreateZipArchive.mockResolvedValue(new Blob(['zip']))
    vi.stubGlobal('URL', class extends URL {})
    URL.createObjectURL = vi.fn(() => 'blob:materials')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url.startsWith('https://example.com/')) return new Response('file')
      const id = url.includes('mat-3') ? 'mat-3' : 'mat-1'
      return new Response(
        JSON.stringify({
          ...mockMaterialDetail,
          id,
          content_url: `https://example.com/${id}.pdf`,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    })

    fireEvent.click(screen.getByRole('button', { name: '一括ダウンロード' }))
    await waitFor(() => expect(clickedHrefs).toEqual(['blob:materials']))
    expect(mockCreateZipArchive.mock.calls[0]?.[0]).toHaveLength(2)
  })

  it.each([
    { flag: 'true', showsCover: true },
    { flag: '', showsCover: false },
  ])(
    'VITE_MATERIAL_CARD_LAYOUT_ENABLED="$flag" のとき PDF 教材の表紙画像を表示するか: $showsCover',
    async ({ flag, showsCover }) => {
      vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', flag)
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('スライド')).toBeInTheDocument()
      })
      expect(
        document.querySelector('img[src="https://example.com/lecture-cover.webp"]') != null
      ).toBe(showsCover)
    }
  )

  it('表紙生成中だけ教材一覧を再取得し、生成完了後の表紙を自動反映する', async () => {
    vi.stubEnv('VITE_MATERIAL_CARD_LAYOUT_ENABLED', 'true')
    let materialRequestCount = 0
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials') {
        materialRequestCount += 1
        return Promise.resolve(
          mockResponse([
            {
              ...mockMaterials[0],
              indexing_status: materialRequestCount === 1 ? 'pending' : 'indexed',
              thumbnail_url:
                materialRequestCount === 1 ? null : 'https://example.com/generated-cover.webp',
            },
          ])
        )
      }
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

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
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials') {
        materialRequestCount += 1
        const coverVersion = materialRequestCount === 1 ? 'expired' : 'refreshed'
        return Promise.resolve(
          mockResponse(
            ['first', 'second'].map((coverName, index) => ({
              ...mockMaterials[0],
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

    renderLecturePage()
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
        id: 'mat-nb',
        title: 'ノートブック教材',
        document_type: 'file',
        file_type: 'ipynb',
        external_url: null,
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
      {
        id: 'mat-txt',
        title: 'テキスト教材',
        document_type: 'file',
        file_type: 'txt',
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
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(materialsWithTypes))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('PDF教材')).toBeInTheDocument()
    })

    expect(screen.getByRole('img', { name: 'PDF' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Notebook' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'テキスト' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '外部リンク' })).toBeInTheDocument()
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
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(materials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    const { container } = renderLecturePage()

    await screen.findByText('日時を表示しない教材')
    const times = container.querySelectorAll('time')
    expect(times).toHaveLength(1)
    expect(times[0]).toHaveAttribute('datetime', '2026-12-06T14:30:00+09:00')
  })

  describe('document', () => {
    const englishSlides = {
      ...mockMaterials[0],
      title: 'Lecture slides',
      revised_at: '2026-04-01T12:00:00Z',
      downloadable: true,
      document: {
        id: 'doc-en',
        locale: 'en',
        title: 'Lecture slides',
        indexing_status: 'indexed',
        revised_at: '2026-04-01T12:00:00Z',
      },
    }

    beforeEach(() => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse(mockLecture))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse([englishSlides]))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })
    })

    it('教材は言語別に重複せず 1 件で、選択されたドキュメントのタイトルを表示し、改訂日は表示しない', async () => {
      renderLecturePage()

      expect(await screen.findAllByText('Lecture slides')).toHaveLength(1)
      expect(screen.queryByText(/改訂/)).not.toBeInTheDocument()
    })

    it('ダウンロードは一覧に表示しているドキュメントを指定して取得する', async () => {
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            id: 'doc-en',
            material_id: 'mat-1',
            locale: 'en',
            title: 'Lecture slides',
            document_type: 'file',
            indexing_status: 'indexed',
            revised_at: '2026-04-01T12:00:00Z',
            downloadable: true,
            content_url: 'https://example-bucket.s3.amazonaws.com/mat-1-en.pdf?sig=x',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )

      renderLecturePage()
      fireEvent.click(await screen.findByRole('button', { name: 'ダウンロード' }))

      await waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      const fetched = fetchSpy.mock.calls[0]?.[0]
      expect(fetched instanceof Request ? fetched.url : String(fetched)).toContain(
        '/v1/documents/doc-en'
      )
    })
  })

  it('ファイル教材カードをクリックするとプレビューを経由せず教材画面へ遷移する', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('スライド')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('スライド'))

    await waitFor(() => {
      expect(screen.getByTestId('material-page')).toBeInTheDocument()
    })

    expect(screen.getByTestId('material-page')).toHaveAttribute('data-course-slug', 'llm-2026s')
    expect(screen.getByTestId('material-page')).toHaveAttribute('data-material-id', 'mat-1')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is_quiz_available が true かつ未受験のとき「チェックを受ける」ボタンが表示されクリックで quiz に遷移', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: true }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary')
        return Promise.resolve(
          mockResponse({
            best_score: null,
            best_total_questions: null,
            latest_score: null,
            latest_total_questions: null,
            attempt_count: 0,
            topic_scores: [],
          })
        )
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('チェックを受ける')).toBeInTheDocument()
    })

    // 任意性の説明文が開始画面遷移前に表示される（AC1）
    expect(
      screen.getByText(
        '理解度チェックは宿題ではなく、実施状況やスコアが修了要件に影響することはありません。'
      )
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText('チェックを受ける'))

    await waitFor(() => {
      expect(screen.getByTestId('quiz-page')).toBeInTheDocument()
    })
  })

  it('既受験時は「チェックを受ける」ボタンが表示されない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: true }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary')
        return Promise.resolve(
          mockResponse({
            best_score: 8,
            best_total_questions: 10,
            latest_score: 6,
            latest_total_questions: 10,
            attempt_count: 2,
            topic_scores: [],
          })
        )
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/my-sessions')
        return Promise.resolve(mockResponse([]))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
    })

    // summary 取得完了を待つ（最高点80%が表示される）
    await waitFor(() => {
      expect(screen.getByText('80%')).toBeInTheDocument()
    })

    expect(screen.queryByText('チェックを受ける')).not.toBeInTheDocument()
  })

  it('quiz/summary 取得失敗時でも「チェックを受ける」ボタンと任意性の説明文が表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: true }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary')
        return Promise.resolve({
          data: undefined,
          error: { message: 'Server error' },
          response: new Response(null, { status: 500 }),
        })
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
    })

    // quizSummary が null（取得失敗）でも利用可能なら導線を表示する（AC1）
    expect(screen.getByText('チェックを受ける')).toBeInTheDocument()
    expect(
      screen.getByText(
        '理解度チェックは宿題ではなく、実施状況やスコアが修了要件に影響することはありません。'
      )
    ).toBeInTheDocument()
  })

  it('is_quiz_available が false のとき「準備中」が表示されクイズカードはクリック不可', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: false }))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterials))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
    })

    expect(screen.getByText('準備中')).toBeInTheDocument()

    fireEvent.click(screen.getByText('理解度チェック'))

    expect(screen.queryByTestId('quiz-page')).not.toBeInTheDocument()
  })

  describe('コース単位の理解度チェック無効 (quiz_disabled: true)', () => {
    const mockQuizDisabledCourse = { ...mockCourse, quiz_disabled: true }

    it('未受験でも「チェックを受ける」カードを表示しない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}')
          return Promise.resolve(mockResponse(mockQuizDisabledCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: true }))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
      })

      expect(screen.queryByText('チェックを受ける')).not.toBeInTheDocument()
      expect(screen.queryByText('この講義の理解度をチェックしましょう')).not.toBeInTheDocument()
    })

    it('is_quiz_available が false でも「準備中」カードを表示しない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}')
          return Promise.resolve(mockResponse(mockQuizDisabledCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: false }))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
      })

      expect(screen.queryByText('準備中')).not.toBeInTheDocument()
      expect(screen.queryByText('理解度チェック')).not.toBeInTheDocument()
    })

    // 過去の受験結果の閲覧のため backend は拒否しないので、フロントの判定をここで固定する
    it('quiz/summary と quiz/my-sessions を呼ばない', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}')
          return Promise.resolve(mockResponse(mockQuizDisabledCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse({ ...mockLecture, is_quiz_available: true }))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse(mockMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })

      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
      })

      const requestedUrls = mockApiGet.mock.calls.map(([url]) => url as string)
      expect(requestedUrls).not.toContain(
        '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary'
      )
      expect(requestedUrls).not.toContain(
        '/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/my-sessions'
      )
    })
  })

  it('LinkDocument クリックでダイアログを開かず外部 URL へのリンクが存在する', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('参考資料')).toBeInTheDocument()
    })

    // LinkDocument の anchor 要素を取得し、属性を検証する
    const linkAnchor = screen.getByRole('link', { name: /参考資料/ })
    expect(linkAnchor).toHaveAttribute('href', 'https://example.com/ref')
    expect(linkAnchor).toHaveAttribute('target', '_blank')
    expect(linkAnchor).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('LinkDocument クリック後にダイアログが表示されない', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('参考資料')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('参考資料'))

    // ダイアログが開かないことを確認
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('非 HTTP(S) LinkDocument (external_url: null) はクリック不可カードとして表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithDisabledLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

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

  it('indexing_status: skipped の LinkDocument は別タブ anchor を維持しつつ「チャット参照対象外」を表示する', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
        return Promise.resolve(mockResponse(mockLecture))
      if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
        return Promise.resolve(mockResponse(mockMaterialsWithSkippedLink))
      if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
      return Promise.resolve(mockResponse(null))
    })

    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('YouTube 補助動画')).toBeInTheDocument()
    })

    // 別タブ anchor が維持されている
    const linkAnchor = screen.getByRole('link', { name: /YouTube 補助動画/ })
    expect(linkAnchor).toHaveAttribute('href', 'https://www.youtube.com/watch?v=example')
    expect(linkAnchor).toHaveAttribute('target', '_blank')
    expect(linkAnchor).toHaveAttribute('rel', 'noopener noreferrer')

    // 「チャット参照対象外」サブラベルが同時に表示される
    expect(screen.getByText('この資料に対する質問は現在サポートされていません')).toBeInTheDocument()
  })

  describe('アナリティクス: chat_message_send', () => {
    it('チャット送信時に画面名つきの chat_message_send (新規スレッド) を送信する', async () => {
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      fireEvent.change(textarea, { target: { value: 'こんにちは' } })

      const submitButton = screen.getByRole('button', { name: /送信/ })
      fireEvent.click(submitButton)

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'chat_message_send')
      expect(callArgs).toBeDefined()
      expect(callArgs![1]).toEqual({
        screen_name: 'lecture_detail',
        thread_kind: 'new',
        thread_correlation_id: 'mock-token',
        scope_type: 'lecture',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
        attached_material_count: 0,
        message_length: 5,
      })
    })

    it('chat_message_send には thread_id が含まれない (新規スレッドは thread_correlation_id のみ)', async () => {
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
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
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('参考資料')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('link', { name: /参考資料/ }))

      expect(mockTrackEvent).toHaveBeenCalledWith('material_link_open', {
        screen_name: 'lecture_detail',
        material_id: 'mat-2',
        material_title: '参考資料',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
        document_type: 'link',
      })
    })

    it('外部 URL はイベントパラメータに含まれない', async () => {
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('参考資料')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('link', { name: /参考資料/ }))

      const callArgs = mockTrackEvent.mock.calls.find(([name]) => name === 'material_link_open')
      expect(callArgs).toBeDefined()
      const params = callArgs![1] as Record<string, unknown>
      expect(Object.keys(params)).not.toContain('external_url')
      expect(Object.keys(params)).not.toContain('url')
    })
  })

  describe('資料カードからのダウンロード', () => {
    // リンク教材は downloadable に関わらずボタンを持たないため、ファイル教材どうしで比べる
    const downloadableMaterials = [
      { ...mockMaterials[0], downloadable: true },
      { ...mockMaterials[0], id: 'mat-3', title: '配布不可ノート', downloadable: false },
      { ...mockMaterials[1], downloadable: true },
    ]

    beforeEach(() => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse(mockLecture))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse(downloadableMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        return Promise.resolve(mockResponse(null))
      })
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('downloadable な教材にだけダウンロードボタンを出し、押すと取得 URL を引いて保存する', async () => {
      // jsdom は実ナビゲーションを行わないため、保存の起動はクリックの発生で観測する
      const clickedHrefs: string[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement
      ) {
        clickedHrefs.push(this.href)
      })
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            ...mockMaterialDetail,
            content_url: 'https://example-bucket.s3.amazonaws.com/mat-1.pdf?sig=x',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )

      renderLecturePage()
      await waitFor(() => {
        expect(screen.getByText('スライド')).toBeInTheDocument()
      })

      expect(screen.getAllByRole('button', { name: 'ダウンロード' })).toHaveLength(1)

      fireEvent.click(screen.getByRole('button', { name: 'ダウンロード' }))

      await waitFor(() => {
        expect(clickedHrefs).toHaveLength(1)
      })
      const fetched = fetchSpy.mock.calls[0]?.[0]
      const fetchedUrl = fetched instanceof Request ? fetched.url : String(fetched)
      expect(fetchedUrl).toContain('/v1/materials/mat-1')
      expect(clickedHrefs[0]).toContain('mat-1.pdf')
      expect(mockTrackEvent).toHaveBeenCalledWith('material_download', {
        screen_name: 'lecture_detail',
        material_id: 'mat-1',
        material_title: 'スライド',
        course_slug: 'llm-2026s',
        lecture_slug: 'lecture-01',
      })
    })
  })
})
