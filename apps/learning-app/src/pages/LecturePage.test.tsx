import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import LecturePage from './LecturePage'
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

// MaterialPreview（実 fetch する）と ColabActions（dropdown）はスタブするが、
// store と buildColabUrl は実物を使い、CoursePage.test と同じく「未オープン/オープン済み」
// 両状態を実 store でテストできるようにする（ページ間のカバレッジ parity）。
// barrel 全体ではなく実 submodule を直接 import することで、material-viewer/pdfjs を
// 引き込まずに済む（jsdom に DOMMatrix が無く import で落ちるため）。
vi.mock('@/features/course', async () => {
  const { useColabOpenedStore } = await import('@/features/course/stores/colabOpenedStore')
  const { buildColabUrl } = await import('@/features/course/colab')
  const { useMaterialDownloadQueue } =
    await import('@/features/course/hooks/useMaterialDownloadQueue')
  return {
    useColabOpenedStore,
    buildColabUrl,
    useMaterialDownloadQueue,
    MaterialPreview: ({ materialId }: { materialId: string }) => (
      <div data-testid="material-preview" data-material-id={materialId} />
    ),
    ColabActions: ({
      colabUrl,
      colabOpened,
      onOpenColab,
    }: {
      colabUrl: string
      colabOpened: boolean
      onOpenColab?: () => void
    }) => (
      <a
        href={colabUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="colab-actions"
        data-colab-opened={colabOpened}
        onClick={onOpenColab}
      >
        {colabOpened ? 'マイドライブを開く' : 'Colab で開く'}
      </a>
    ),
  }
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
              element={<div data-testid="material-page">material page</div>}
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
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(mockResponse(mockMaterialDetail))
      return Promise.resolve(mockResponse(null))
    })
  })

  it('講義タイトルと教材一覧を表示する', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('第1回 大規模言語モデルの基礎')).toBeInTheDocument()
    })

    expect(screen.getByText('スライド')).toBeInTheDocument()
    expect(screen.getByText('参考資料')).toBeInTheDocument()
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

    expect(screen.getByText('PDF')).toBeInTheDocument()
    expect(screen.getByText('Notebook')).toBeInTheDocument()
    expect(screen.getByText('テキスト')).toBeInTheDocument()
    expect(screen.getByText('外部リンク')).toBeInTheDocument()
  })

  it('教材カードをクリックするとプレビューダイアログに PDF ビューアが表示される', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('スライド')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('スライド'))

    await waitFor(() => {
      expect(screen.getByTestId('material-preview')).toBeInTheDocument()
    })

    expect(screen.getByTestId('material-preview')).toHaveAttribute('data-material-id', 'mat-1')
  })

  it('「全画面で見る」をクリックすると教材画面ルートに遷移する', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('スライド')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('スライド'))

    await waitFor(() => {
      expect(screen.getByText('全画面で見る')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('全画面で見る'))

    await waitFor(() => {
      expect(screen.getByTestId('material-page')).toBeInTheDocument()
    })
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

    // この 2 本は backend では拒否されない（過去の受験結果の閲覧のため）。無効コースで
    // 受験結果を取りに行かないことはフロント側の判定でしか担保できないので、ここで固定する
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

  it('LinkDocument クリックで PreviewDialog を開かず外部 URL へのリンクが存在する', async () => {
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

  it('LinkDocument クリック後に PreviewDialog が表示されない', async () => {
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
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(mockResponse(mockMaterialDetail))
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
      if (url === '/v1/materials/{material_id}')
        return Promise.resolve(mockResponse(mockMaterialDetail))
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

  it('FileDocument クリックで PreviewDialog が開く', async () => {
    renderLecturePage()

    await waitFor(() => {
      expect(screen.getByText('スライド')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('スライド'))

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  describe('Colab 導線', () => {
    const notebookMaterials = [
      {
        id: 'mat-nb',
        title: '演習ノートブック',
        document_type: 'file',
        file_type: 'ipynb',
        external_url: null,
        content_url: 'https://example.com/notebook.ipynb',
        google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
        indexing_status: 'indexed',
        revised_at: '2026-03-01T10:00:00+09:00',
      },
    ]

    // localStorage 由来の「Colab 開いた」記録を実 store でテスト間リセットする
    beforeEach(() => {
      useColabOpenedStore.setState({ openedMaterialIds: {} })
    })

    const mockNotebook = () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/courses/{course_slug}') return Promise.resolve(mockResponse(mockCourse))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}')
          return Promise.resolve(mockResponse(mockLecture))
        if (url === '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials')
          return Promise.resolve(mockResponse(notebookMaterials))
        if (url === '/v1/threads') return Promise.resolve(mockResponse({ threads: [] }))
        if (url === '/v1/materials/{material_id}')
          return Promise.resolve(mockResponse(mockMaterialDetail))
        return Promise.resolve(mockResponse(null))
      })
    }

    it('google_drive_file_id を持つノートブック教材のプレビューで「Colab で開く」が表示される', async () => {
      mockNotebook()

      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('演習ノートブック')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('演習ノートブック'))

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      })

      expect(screen.getByTestId('colab-actions')).toHaveAttribute(
        'href',
        'https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'
      )
    })

    it('google_drive_file_id を持たない教材のプレビューには「Colab で開く」が表示されない', async () => {
      renderLecturePage()

      await waitFor(() => {
        expect(screen.getByText('スライド')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('スライド'))

      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      })

      expect(screen.queryByTestId('colab-actions')).not.toBeInTheDocument()
    })

    it('Colab を開いたことがある教材のプレビューでは colabOpened=true で導線が出る', async () => {
      useColabOpenedStore.setState({ openedMaterialIds: { 'mat-nb': true } })
      mockNotebook()

      renderLecturePage()
      await waitFor(() => expect(screen.getByText('演習ノートブック')).toBeInTheDocument())
      fireEvent.click(screen.getByText('演習ノートブック'))
      await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())

      expect(screen.getByTestId('colab-actions')).toHaveAttribute('data-colab-opened', 'true')
    })

    it('「Colab で開く」クリックで遷移を記録し colabOpened=true に切り替わる', async () => {
      mockNotebook()

      renderLecturePage()
      await waitFor(() => expect(screen.getByText('演習ノートブック')).toBeInTheDocument())
      fireEvent.click(screen.getByText('演習ノートブック'))
      await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())

      const action = screen.getByTestId('colab-actions')
      expect(action).toHaveAttribute('data-colab-opened', 'false')
      fireEvent.click(action)

      await waitFor(() =>
        expect(screen.getByTestId('colab-actions')).toHaveAttribute('data-colab-opened', 'true')
      )
      expect(useColabOpenedStore.getState().openedMaterialIds['mat-nb']).toBe(true)
    })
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
    // downloadable: false の出し分けは「ファイル教材どうし」で比べないと確かめられない。
    // リンク教材は downloadable の値に関わらずボタンを持たないため、
    // 対照にリンクを置くと downloadable の判定を消しても件数が変わらない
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

      // 3 件のうちボタンが出るのは downloadable なファイル教材 1 件だけ。
      // 残りは配布不可のファイル教材（downloadable: false）と、downloadable な外部リンク教材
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
