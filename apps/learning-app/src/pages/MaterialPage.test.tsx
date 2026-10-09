import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import MaterialPage from './MaterialPage'
import { TestApiProvider } from '@/test/api-test-utils'
import { useColabOpenedStore, useMaterialLastPageStore } from '@/features/course'
import { useChatStore } from '@/features/chat'
import { useLayoutStore } from '@/stores/layoutStore'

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

// 送信時にサーバーからスレッド ID が確定する（SSE の data-thread 相当）かどうかをテストごとに
// 切り替える。null なら確定しないまま＝仮 ID が残る。
const chatStream = vi.hoisted(() => ({
  confirmedThreadId: null as string | null,
  // 実物の sendMessage は送信時点のストアで既存 / 新規を判定するため、その時点の在否を控える。
  storeHadThreadOnSend: null as boolean | null,
}))

vi.mock('@/features/chat/hooks/useChatStream', () => ({
  useChatStream: () => ({
    sendMessage: vi.fn(
      (
        _text: string,
        options?: { threadId?: string; onThreadConfirmed?: (id: string) => void }
      ) => {
        chatStream.storeHadThreadOnSend = options?.threadId
          ? useChatStore.getState().threads.has(options.threadId)
          : null
        // 実物は SSE の data-thread 受信時（送信呼び出しが返ったあと）に呼ぶため、
        // 同期では呼ばない。同期にすると仮 ID の設定に上書きされ、実物と挙動が変わる。
        if (chatStream.confirmedThreadId) {
          const confirmed = chatStream.confirmedThreadId
          queueMicrotask(() => options?.onThreadConfirmed?.(confirmed))
        }
        return 'mock-request-token'
      }
    ),
    stop: vi.fn(),
    status: 'idle',
    isLoading: false,
    error: null,
  }),
}))

vi.mock('@quri/material-viewer', async () => {
  const React = await import('react')
  // 新 contract: full viewer は currentPage/tapNavigation を受け取らず、
  // onLoadSuccess（総ページ数）と onPageChange（IO 観測ページ）を親へ通知するだけ。
  // n/total 表示は親（MaterialPage）のヘッダが担う。
  // initialPage は実物の PdfViewer と同じく mount 時点の値で確定する（後からの prop 変化
  // では再復元しない）ため、mock も useState の初期値でキャプチャして data 属性に出す。
  // 親が key で remount しない限り新しい値が反映されない実物の契約をそのまま模倣することで、
  // SPA 内の教材切替テストが「key の有無」を検証できる。
  const MaterialFullViewer = ({
    url,
    onPageChange,
    onLoadSuccess,
    initialPage,
  }: {
    url: string
    onPageChange?: (page: number) => void
    onLoadSuccess?: (numPages: number) => void
    initialPage?: number
  }) => {
    const [mountInitialPage] = React.useState(initialPage)
    const isNotebook = url.endsWith('.ipynb')
    if (isNotebook) {
      return React.createElement('div', { 'data-testid': 'notebook-viewer' })
    }
    return React.createElement(
      'div',
      { 'data-testid': 'pdf-viewer', 'data-initial-page': String(mountInitialPage) },
      // onLoadSuccess(10) を発火し、親の totalPages を 10 に設定させる
      React.createElement('button', { onClick: () => onLoadSuccess?.(10) }, 'load'),
      // IO 観測のシミュレーション: onPageChange(3) を発火させる
      React.createElement('button', { onClick: () => onPageChange?.(3) }, 'observe-page-3')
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

function renderMaterialPage(
  courseSlug = 'llm-2026s',
  materialId = 'llm-2026s-lecture-01-mat-1',
  search = ''
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <MemoryRouter initialEntries={[`/courses/${courseSlug}/materials/${materialId}${search}`]}>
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

  it('onLoadSuccess でページ数が設定されるとヘッダに n/total が表示される', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    // トリガー: load ボタンで onLoadSuccess を呼び、totalPages を設定する
    fireEvent.click(screen.getByText('load'))

    // ヘッダに read-only の現在ページ / 総ページ数が表示される（初期 currentPage=1）
    await waitFor(() => {
      expect(screen.getByText('1 / 10')).toBeInTheDocument()
    })
  })

  it('IO 観測で onPageChange が発火するとヘッダの現在ページが更新される', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('load'))
    await waitFor(() => {
      expect(screen.getByText('1 / 10')).toBeInTheDocument()
    })

    // スクロールで3ページ目が最も見えている状況をシミュレート
    fireEvent.click(screen.getByText('observe-page-3'))
    await waitFor(() => {
      expect(screen.getByText('3 / 10')).toBeInTheDocument()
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
      // n/total 表示がされていることを確認してからダウンロードボタンの不在を確認
      expect(screen.getByText('1 / 10')).toBeInTheDocument()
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

  it('ダウンロードボタンを押すと material_download を送る', async () => {
    // 講義詳細ページのカードからの DL だけを計測すると、ビューアからの DL が
    // まるごと抜け落ちて「ダウンロード率」の分母に使えなくなる
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'ダウンロード' })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('link', { name: 'ダウンロード' }))

    expect(mockTrackEvent).toHaveBeenCalledWith('material_download', {
      screen_name: 'material_detail',
      material_id: mockMaterial.id,
      material_title: mockMaterial.title,
      course_slug: mockMaterial.course_slug,
      lecture_slug: mockMaterial.lecture_slug,
    })
  })

  it('PDF 教材で load 前でも downloadable: true ならダウンロードボタンが表示される', async () => {
    renderMaterialPage()

    await waitFor(() => {
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
    })

    // load 前: ページ送りUIなし（縦スクロールのため）、DLボタンあり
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

  describe('Colab 導線', () => {
    const COLAB_URL = 'https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'
    const MY_DRIVE_URL = 'https://drive.google.com/drive/my-drive'

    const notebookResponse = () =>
      mockResponse({
        ...mockMaterial,
        content_url: 'https://example.com/notebook.ipynb',
        file_type: 'ipynb',
        google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
      })

    beforeEach(() => {
      // localStorage 由来の「Colab 開いた」記録をテスト間でリセットする
      useColabOpenedStore.setState({ openedMaterialIds: {} })
    })

    it('google_drive_file_id を持つノートブック教材で「Colab で開く」が新規タブリンクとして表示される', async () => {
      mockApiGet.mockImplementation((url: string) => {
        if (url === '/v1/materials/{material_id}')
          return Promise.resolve(
            mockResponse({
              ...mockMaterial,
              content_url: 'https://example.com/notebook.ipynb',
              file_type: 'ipynb',
              google_drive_file_id: '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU',
            })
          )
        return Promise.resolve(mockResponse(null))
      })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('notebook-viewer')).toBeInTheDocument()
      })

      const colabLink = screen.getByRole('link', { name: 'Colab で開く' })
      expect(colabLink).toHaveAttribute('href', COLAB_URL)
      expect(colabLink).toHaveAttribute('target', '_blank')
    })

    it('google_drive_file_id を持たない教材では「Colab で開く」が表示されない', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })

      expect(screen.queryByRole('link', { name: 'Colab で開く' })).not.toBeInTheDocument()
    })

    it('未オープン時は「マイドライブを開く」導線が出ない', async () => {
      mockApiGet.mockImplementation((url: string) =>
        url === '/v1/materials/{material_id}'
          ? Promise.resolve(notebookResponse())
          : Promise.resolve(mockResponse(null))
      )

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByRole('link', { name: 'Colab で開く' })).toBeInTheDocument()
      })
      expect(screen.queryByRole('link', { name: 'マイドライブを開く' })).not.toBeInTheDocument()
    })

    it('「Colab で開く」をクリックすると「マイドライブを開く」導線が現れる', async () => {
      mockApiGet.mockImplementation((url: string) =>
        url === '/v1/materials/{material_id}'
          ? Promise.resolve(notebookResponse())
          : Promise.resolve(mockResponse(null))
      )

      renderMaterialPage()

      const colabLink = await screen.findByRole('link', { name: 'Colab で開く' })
      fireEvent.click(colabLink)

      const myDriveLink = await screen.findByRole('link', { name: 'マイドライブを開く' })
      expect(myDriveLink).toHaveAttribute('href', MY_DRIVE_URL)
      expect(myDriveLink).toHaveAttribute('target', '_blank')
      // Colab 導線も引き続き出る
      expect(screen.getByRole('link', { name: 'Colab で開く' })).toHaveAttribute('href', COLAB_URL)
    })

    it('既に Colab を開いた教材は最初から「マイドライブを開く」導線が出る', async () => {
      useColabOpenedStore.setState({ openedMaterialIds: { [mockMaterial.id]: true } })
      mockApiGet.mockImplementation((url: string) =>
        url === '/v1/materials/{material_id}'
          ? Promise.resolve(notebookResponse())
          : Promise.resolve(mockResponse(null))
      )

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByRole('link', { name: 'マイドライブを開く' })).toHaveAttribute(
          'href',
          MY_DRIVE_URL
        )
      })
    })
  })

  describe('zoom コントロール', () => {
    it('load 後に zoom コントロールが表示され、初期 100% では拡大・縮小両方とも有効', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))

      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })
      // 初期 zoom=1.0: 拡大・縮小とも有効（範囲 0.25〜4.0）
      expect(screen.getByLabelText('拡大表示')).not.toBeDisabled()
      expect(screen.getByLabelText('全体表示')).not.toBeDisabled()
    })

    it('拡大ボタンで倍率が上がり、上限 400% で拡大ボタンが disabled になる', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })

      const zoomIn = screen.getByLabelText('拡大表示')
      // 1.0 → 4.0 まで 0.25 刻みで 12 クリック（disabled 後の余分なクリックは no-op）
      for (let i = 0; i < 15; i++) {
        fireEvent.click(zoomIn)
      }

      await waitFor(() => {
        expect(screen.getByText('400%')).toBeInTheDocument()
      })
      expect(screen.getByLabelText('拡大表示')).toBeDisabled()
    })

    it('下限 25% まで縮小すると縮小ボタンが disabled になりそれ以上下がらない', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      await waitFor(() => {
        expect(screen.getByText('100%')).toBeInTheDocument()
      })

      // 1.0 から 0.25 刻みで下限 0.25 まで（disabled 後の余分なクリックは no-op）
      const zoomOut = screen.getByLabelText('全体表示')
      for (let i = 0; i < 6; i++) {
        fireEvent.click(zoomOut)
      }

      await waitFor(() => {
        expect(screen.getByText('25%')).toBeInTheDocument()
      })
      expect(screen.getByLabelText('全体表示')).toBeDisabled()
    })
  })

  describe('教材切替時のビューア状態', () => {
    it('PDF から notebook へ SPA 内で遷移するとページ表示と zoom 操作がヘッダから消える', async () => {
      mockApiGet.mockImplementation(
        (url: string, opts?: { params?: { path?: { material_id?: string } } }) => {
          if (url === '/v1/materials/{material_id}') {
            const id = opts?.params?.path?.material_id ?? mockMaterial.id
            return Promise.resolve(
              mockResponse({
                ...mockMaterial,
                id,
                ...(id === 'mat-notebook'
                  ? { content_url: 'https://example.com/notebook.ipynb' }
                  : {}),
              })
            )
          }
          return Promise.resolve(mockResponse(null))
        }
      )

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      render(
        <QueryClientProvider client={queryClient}>
          <TestApiProvider>
            <MemoryRouter initialEntries={['/courses/llm-2026s/materials/mat-pdf']}>
              <Link to="/courses/llm-2026s/materials/mat-notebook">go-to-notebook</Link>
              <Routes>
                <Route
                  path="/courses/:courseSlug/materials/:materialId"
                  element={<MaterialPage />}
                />
              </Routes>
            </MemoryRouter>
          </TestApiProvider>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      await waitFor(() => {
        expect(screen.getByText('1 / 10')).toBeInTheDocument()
      })
      expect(screen.getByLabelText('拡大表示')).toBeInTheDocument()

      fireEvent.click(screen.getByText('go-to-notebook'))

      await waitFor(() => {
        expect(screen.getByTestId('notebook-viewer')).toBeInTheDocument()
      })
      expect(screen.queryByText('1 / 10')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('拡大表示')).not.toBeInTheDocument()
    })

    it('PDF から別の PDF へ SPA 内で遷移すると現在ページと zoom が初期値へ戻る', async () => {
      mockApiGet.mockImplementation(
        (url: string, opts?: { params?: { path?: { material_id?: string } } }) => {
          if (url === '/v1/materials/{material_id}') {
            return Promise.resolve(
              mockResponse({
                ...mockMaterial,
                id: opts?.params?.path?.material_id ?? mockMaterial.id,
              })
            )
          }
          return Promise.resolve(mockResponse(null))
        }
      )

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      render(
        <QueryClientProvider client={queryClient}>
          <TestApiProvider>
            <MemoryRouter initialEntries={['/courses/llm-2026s/materials/mat-pdf-a']}>
              <Link to="/courses/llm-2026s/materials/mat-pdf-b">go-to-pdf-b</Link>
              <Routes>
                <Route
                  path="/courses/:courseSlug/materials/:materialId"
                  element={<MaterialPage />}
                />
              </Routes>
            </MemoryRouter>
          </TestApiProvider>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      fireEvent.click(screen.getByText('observe-page-3'))
      fireEvent.click(screen.getByLabelText('拡大表示'))
      fireEvent.click(screen.getByLabelText('拡大表示'))
      await waitFor(() => {
        expect(screen.getByText('3 / 10')).toBeInTheDocument()
      })
      expect(screen.getByText('150%')).toBeInTheDocument()

      fireEvent.click(screen.getByText('go-to-pdf-b'))

      await waitFor(() => {
        expect(screen.queryByText('3 / 10')).not.toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      await waitFor(() => {
        expect(screen.getByText('1 / 10')).toBeInTheDocument()
      })
      expect(screen.getByText('100%')).toBeInTheDocument()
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

      // load ボタンクリックで再レンダーを発生させる
      fireEvent.click(screen.getByText('load'))

      await waitFor(() => {
        expect(screen.getByText('1 / 10')).toBeInTheDocument()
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

  describe('ページ位置の保存と復元（issue #1211）', () => {
    beforeEach(() => {
      // localStorage 由来の保存ページをテスト間でリセットする
      window.localStorage.clear()
      useMaterialLastPageStore.setState({ lastPageByMaterialId: {} })
    })

    it('保存済みページがあれば viewer に initialPage として渡す', async () => {
      useMaterialLastPageStore.setState({ lastPageByMaterialId: { [mockMaterial.id]: 7 } })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '7')
      })
    })

    it('保存が無ければ initialPage は undefined（1 ページ目から表示・現行どおり）', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', 'undefined')
      })
    })

    it('IO が観測したページを教材キーで保存し、ヘッダ表示も更新する', async () => {
      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      fireEvent.click(screen.getByText('observe-page-3'))

      await waitFor(() => {
        expect(screen.getByText('3 / 10')).toBeInTheDocument()
      })
      expect(useMaterialLastPageStore.getState().lastPageByMaterialId[mockMaterial.id]).toBe(3)
    })

    it('復元後の観測でも保存が継続する（保存済みの教材で新しいページが上書き保存される）', async () => {
      useMaterialLastPageStore.setState({ lastPageByMaterialId: { [mockMaterial.id]: 7 } })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument()
      })
      fireEvent.click(screen.getByText('load'))
      fireEvent.click(screen.getByText('observe-page-3'))

      await waitFor(() => {
        expect(useMaterialLastPageStore.getState().lastPageByMaterialId[mockMaterial.id]).toBe(3)
      })
    })

    it('別教材の保存値は適用されない（教材ごとに独立）', async () => {
      useMaterialLastPageStore.setState({ lastPageByMaterialId: { 'other-material': 9 } })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', 'undefined')
      })
    })

    it('SPA 内で別教材へ遷移すると viewer が作り直され、遷移先教材の保存値から復元される', async () => {
      // 実物の PdfViewer は mount 時に復元先を確定するため、教材切替で viewer を
      // remount（key={materialId}）しない実装だと mock の data-initial-page が
      // 遷移前の値のまま残り、このテストが落ちる
      useMaterialLastPageStore.setState({
        lastPageByMaterialId: { 'mat-A': 5, 'mat-B': 9 },
      })
      mockApiGet.mockImplementation(
        (url: string, opts?: { params?: { path?: { material_id?: string } } }) => {
          if (url === '/v1/materials/{material_id}') {
            const id = opts?.params?.path?.material_id ?? mockMaterial.id
            return Promise.resolve(mockResponse({ ...mockMaterial, id }))
          }
          return Promise.resolve(mockResponse(null))
        }
      )

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      render(
        <QueryClientProvider client={queryClient}>
          <TestApiProvider>
            <MemoryRouter initialEntries={['/courses/llm-2026s/materials/mat-A']}>
              <Link to="/courses/llm-2026s/materials/mat-B">go-to-mat-B</Link>
              <Routes>
                <Route
                  path="/courses/:courseSlug/materials/:materialId"
                  element={<MaterialPage />}
                />
              </Routes>
            </MemoryRouter>
          </TestApiProvider>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '5')
      })

      fireEvent.click(screen.getByText('go-to-mat-B'))

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '9')
      })
    })
  })

  describe('言語版（document）', () => {
    const documentOf = (id: string, locale: string, title: string) => ({
      id,
      locale,
      title,
      indexing_status: 'indexed',
      revised_at: '2026-04-01T10:00:00+09:00',
    })
    const japanese = {
      ...mockMaterial,
      file_type: 'pdf',
      document: documentOf('doc-ja', 'ja', '講義スライド'),
      document_resolution: { display_locale: 'ja', reason: 'display_locale' },
    }
    const english = {
      ...mockMaterial,
      title: 'Lecture slides',
      file_type: 'pdf',
      content_url: 'https://example.com/en.pdf',
      document: documentOf('doc-en', 'en', 'Lecture slides'),
      document_resolution: { display_locale: 'ja', reason: 'english' },
    }
    const respondWith = (material: unknown) =>
      mockApiGet.mockImplementation((url: string) =>
        Promise.resolve(mockResponse(url === '/v1/materials/{material_id}' ? material : null))
      )

    beforeEach(() => {
      window.localStorage.clear()
      useMaterialLastPageStore.setState({ lastPageByMaterialId: {} })
    })

    it('最後に見ていた位置は教材ではなく表示中の言語版ごとに保存・復元する', async () => {
      // 言語版が違えばページ構成も違うため、別の版の位置を引き継がない
      useMaterialLastPageStore.setState({
        lastPageByMaterialId: { [mockMaterial.id]: 4, 'doc-ja': 7 },
      })
      respondWith(japanese)

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '7')
      })
      fireEvent.click(screen.getByText('observe-page-3'))
      await waitFor(() => {
        expect(useMaterialLastPageStore.getState().lastPageByMaterialId['doc-ja']).toBe(3)
      })
      expect(useMaterialLastPageStore.getState().lastPageByMaterialId[mockMaterial.id]).toBe(4)
    })

    it('ダウンロードは表示中の言語版のファイルと、そのタイトル由来の保存名を使う', async () => {
      respondWith(english)

      renderMaterialPage()

      const link = await screen.findByRole('link', { name: 'ダウンロード' })
      expect(link).toHaveAttribute('href', 'https://example.com/en.pdf')
      expect(link).toHaveAttribute('download', 'Lecture slides.pdf')
    })

    it('教材切替なしに表示中の言語版が変わると viewer を作り直し、新しい版の保存位置から復元する', async () => {
      useMaterialLastPageStore.setState({
        lastPageByMaterialId: { 'doc-ja': 5, 'doc-en': 9 },
      })
      respondWith(japanese)
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={queryClient}>
          <TestApiProvider>
            <MemoryRouter initialEntries={[`/courses/llm-2026s/materials/${mockMaterial.id}`]}>
              <Routes>
                <Route
                  path="/courses/:courseSlug/materials/:materialId"
                  element={<MaterialPage />}
                />
              </Routes>
            </MemoryRouter>
          </TestApiProvider>
        </QueryClientProvider>
      )
      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '5')
      })

      // 言語設定の変更で再取得された結果（別言語の版）が届いた状況
      act(() => {
        queryClient.setQueryData(
          [
            'get',
            '/v1/materials/{material_id}',
            { params: { path: { material_id: mockMaterial.id } } },
          ],
          english
        )
      })

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '9')
      })
    })

    it('document を返さない旧サーバーの教材は従来どおり教材ごとの保存位置で表示する', async () => {
      useMaterialLastPageStore.setState({ lastPageByMaterialId: { [mockMaterial.id]: 6 } })

      renderMaterialPage()

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer')).toHaveAttribute('data-initial-page', '6')
      })
    })

    it('閲覧計測には選択された言語版のタイトルを使う', async () => {
      respondWith(english)

      renderMaterialPage()

      await waitFor(() => {
        expect(mockTrackEvent).toHaveBeenCalledWith(
          'material_view',
          expect.objectContaining({ material_title: 'Lecture slides' })
        )
      })
    })
  })
})

describe('MaterialPage チャットのメッセージアクション結線', () => {
  const THREAD_ID = 'thread-1'

  function seedThread() {
    useChatStore.getState().setMessages(THREAD_ID, [
      { id: 'm1', role: 'user', content: '質問', timestamp: 1000 },
      {
        id: 'm2',
        role: 'assistant',
        content: '回答',
        timestamp: 2000,
        feedback: null,
        citations: [
          {
            sourceType: 'material',
            mediaType: 'application/pdf',
            title: '引用元教材',
            excerpt: '抜粋',
            materialId: 'mat-cited',
            documentType: 'file',
            externalUrl: null,
            pageNumber: 2,
          },
        ],
      },
    ])
  }

  /** 空状態の「最近のチャット」から既存スレッドを開いた状態にする */
  async function openStoredThread(threadDetail: unknown = null) {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}') return Promise.resolve(mockResponse(mockMaterial))
      if (url === '/v1/threads')
        return Promise.resolve(
          mockResponse({
            threads: [
              {
                id: THREAD_ID,
                title: '前のチャット',
                scope: { type: 'lecture', course_slug: 'llm-2026s', lecture_slug: 'lecture-01' },
              },
            ],
          })
        )
      if (url === '/v1/threads/{thread_id}') return Promise.resolve(mockResponse(threadDetail))
      return Promise.resolve(mockResponse(null))
    })

    renderMaterialPage()
    await waitFor(() => expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument())

    fireEvent.click(await screen.findByRole('button', { name: /前のチャット/ }))
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    chatStream.confirmedThreadId = null
    chatStream.storeHadThreadOnSend = null
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}') return Promise.resolve(mockResponse(mockMaterial))
      return Promise.resolve(mockResponse(null))
    })
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
    useLayoutStore.setState({ chatOpen: true })
    seedThread()
  })

  it('AI 回答の下にコピー・Good/Bad のアクション行と引用元カードが出る', async () => {
    await openStoredThread()

    expect(await screen.findByRole('button', { name: 'コピー' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bad' })).toBeInTheDocument()
    // 引用元は既定で折りたたみ表示なので、件数トリガーの存在で確認する
    expect(screen.getByText('1件の引用元')).toBeInTheDocument()
  })

  it('Good を押すとフィードバックが保存され、ストアにも反映される', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))
    await openStoredThread()

    fireEvent.click(await screen.findByRole('button', { name: 'Good' }))

    await waitFor(() =>
      expect(useChatStore.getState().threads.get(THREAD_ID)?.messages[1].feedback).toBe('good')
    )
    const feedbackCall = fetchSpy.mock.calls.find((call) => {
      const url = typeof call[0] === 'string' ? call[0] : (call[0] as Request).url
      return url.includes('/v1/messages/m2/feedback')
    })
    expect(feedbackCall).toBeDefined()
    expect((feedbackCall![0] as Request).method).toBe('PUT')
  })

  it('サーバー表示へフォールバック中でもストアを復元して Good を反映する', async () => {
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))
    await openStoredThread({
      id: THREAD_ID,
      title: '前のチャット',
      messages: [
        {
          id: 'm2',
          role: 'assistant',
          content: '回答',
          citations: [],
          references: [],
          trace_steps: [],
          sent_at: '2026-08-08T00:00:00Z',
          feedback: null,
        },
      ],
      scope: { type: 'lecture', course_slug: 'llm-2026s', lecture_slug: 'lecture-01' },
      instructor_questions: [],
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Good' }))

    await waitFor(() =>
      expect(useChatStore.getState().threads.get(THREAD_ID)?.messages[0].feedback).toBe('good')
    )
    expect(fetchSpy).toHaveBeenCalled()
  })

  it('履歴から開いたスレッドへの送信は、ストア復元後に行う（新規スレッドが作られない）', async () => {
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
    await openStoredThread({
      id: THREAD_ID,
      title: '前のチャット',
      messages: [
        {
          id: 'm2',
          role: 'assistant',
          content: '回答',
          citations: [],
          references: [],
          trace_steps: [],
          sent_at: '2026-08-08T00:00:00Z',
          feedback: null,
        },
      ],
      scope: { type: 'lecture', course_slug: 'llm-2026s', lecture_slug: 'lecture-01' },
      instructor_questions: [],
    })
    // 詳細の到着前に送ると復元自体が起きないため、表示を待ってから送信する。
    expect(await screen.findByText('回答')).toBeInTheDocument()

    const input = screen.getByPlaceholderText('質問を入力…')
    fireEvent.change(input, { target: { value: '追加の質問' } })
    fireEvent.submit(input.closest('form')!)

    expect(chatStream.storeHadThreadOnSend).toBe(true)
  })

  it('スレッド ID が確定したらスレッド詳細を取得する', async () => {
    chatStream.confirmedThreadId = 'thread-confirmed'
    renderMaterialPage()
    await waitFor(() => expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument())

    fireEvent.change(await screen.findByPlaceholderText('質問を入力…'), {
      target: { value: 'こんにちは' },
    })
    fireEvent.submit(screen.getByPlaceholderText('質問を入力…').closest('form')!)

    await waitFor(() =>
      expect(mockApiGet.mock.calls.some((call) => call[0] === '/v1/threads/{thread_id}')).toBe(true)
    )
  })

  it('新規スレッドの仮 ID のあいだはスレッド詳細を取得しない（サーバーに存在しないため）', async () => {
    renderMaterialPage()
    await waitFor(() => expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument())

    fireEvent.change(await screen.findByPlaceholderText('質問を入力…'), {
      target: { value: 'こんにちは' },
    })
    fireEvent.submit(screen.getByPlaceholderText('質問を入力…').closest('form')!)

    await waitFor(() => expect(mockApiGet).toHaveBeenCalled())
    expect(mockApiGet.mock.calls.some((call) => call[0] === '/v1/threads/{thread_id}')).toBe(false)
  })
})

describe('MaterialPage 講師への質問の詳細パネル', () => {
  const THREAD_ID = 'thread-iq'

  const serverThreadWithQuestion = {
    id: THREAD_ID,
    title: '前のチャット',
    messages: [],
    scope: { type: 'lecture', course_slug: 'llm-2026s', lecture_slug: 'lecture-01' },
    instructor_questions: [
      {
        id: 'iq-1',
        status: 'closed',
        question_text: '講師への質問',
        answer_text: 'これは講師の回答本文です',
        asked_at: '2026-08-07T00:00:00Z',
        answered_at: '2026-08-07T01:00:00Z',
        answer_read_at: '2026-08-07T02:00:00Z',
      },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    useChatStore.setState({ threads: new Map(), pendingRedirects: new Map() })
    useLayoutStore.setState({ chatOpen: true })
    useChatStore.getState().setMessages(THREAD_ID, [
      { id: 'm1', role: 'user', content: '質問', timestamp: 1000 },
      { id: 'm2', role: 'assistant', content: '回答', timestamp: 2000, feedback: null },
    ])
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/materials/{material_id}') return Promise.resolve(mockResponse(mockMaterial))
      if (url === '/v1/threads')
        return Promise.resolve(
          mockResponse({
            threads: [
              {
                id: THREAD_ID,
                title: '前のチャット',
                scope: { type: 'lecture', course_slug: 'llm-2026s', lecture_slug: 'lecture-01' },
              },
            ],
          })
        )
      if (url === '/v1/threads/{thread_id}')
        return Promise.resolve(mockResponse(serverThreadWithQuestion))
      return Promise.resolve(mockResponse(null))
    })
  })

  async function openThreadFromRecent() {
    fireEvent.click(await screen.findByRole('button', { name: /前のチャット/ }))
  }

  it('タイムラインのステータス行をクリックすると詳細パネルが開き、講師の回答が読める', async () => {
    renderMaterialPage()
    await waitFor(() => expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument())

    await openThreadFromRecent()

    fireEvent.click(await screen.findByText('講師から回答が届きました'))

    expect(await screen.findByText('これは講師の回答本文です')).toBeInTheDocument()
  })

  it('新規チャットに切り替えると詳細パネルの選択が URL ごと落ち、スレッドを開き直しても勝手に開かない', async () => {
    renderMaterialPage('llm-2026s', 'llm-2026s-lecture-01-mat-1', '?instructorQuestion=iq-1')
    await waitFor(() => expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument())

    fireEvent.click(await screen.findByRole('button', { name: '新規チャット' }))

    await openThreadFromRecent()

    expect(await screen.findByText('講師から回答が届きました')).toBeInTheDocument()
    expect(screen.queryByText('これは講師の回答本文です')).toBeNull()
  })
})
