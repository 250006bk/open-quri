import { act } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { CHANGELOG_VERSION, useChangelogSeenStore } from '@/features/changelog'
import { useLocaleStore } from '@/stores/localeStore'
import { mockLocaleApiResponse } from '@/test/locale-direction-test-utils'

const mockApiGet = vi.fn()
const mockApiPut = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
    PUT: (...args: unknown[]) => mockApiPut(...args),
  },
}))

// Mock heavy page components
vi.mock('@/pages/HomePage', () => ({
  default: () => <div data-testid="home-page">HomePage</div>,
}))

vi.mock('@/pages/CoursePage', () => ({
  default: () => <div data-testid="course-page">CoursePage</div>,
}))

vi.mock('@/pages/LecturePage', () => ({
  default: () => <div data-testid="lecture-page">LecturePage</div>,
}))

vi.mock('@/pages/ChatPage', () => ({
  default: () => <div data-testid="chat-page">ChatPage</div>,
}))

vi.mock('@/pages/ChangelogPage', () => ({
  default: () => <div data-testid="changelog-page">ChangelogPage</div>,
}))

vi.mock('@/pages/MaterialPage', () => ({
  default: () => <div data-testid="material-page">MaterialPage</div>,
}))

vi.mock('@/pages/QuizPage', () => ({
  default: () => <div data-testid="quiz-page">QuizPage</div>,
}))

vi.mock('@/pages/ResultsPage', () => ({
  default: () => <div data-testid="results-page">ResultsPage</div>,
}))
function mockAppApiGet(courses: unknown[] = []) {
  mockApiGet.mockImplementation((url: string) => {
    if (url === '/v1/users/me/settings') {
      return Promise.resolve(mockLocaleApiResponse({ display_locale: 'ja' }))
    }
    if (url === '/v1/users/me/courses') return Promise.resolve(mockLocaleApiResponse(courses))
    if (url === '/v1/threads') return Promise.resolve(mockLocaleApiResponse({ threads: [] }))
    return Promise.resolve(mockLocaleApiResponse([]))
  })
}

async function renderAppPage(testId: string) {
  render(<App />)
  await waitFor(() => {
    expect(screen.getByTestId(testId)).toBeInTheDocument()
  })
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/')
    useLocaleStore.setState({ locale: 'ja' })
    document.documentElement.lang = 'ja'
    document.documentElement.dir = 'ltr'
    // ローカルモードテストで LocalApiProvider が呼ぶ PUT のデフォルト応答
    mockApiPut.mockResolvedValue({ data: undefined, error: undefined })
  })

  it('/ でホーム画面を表示する', async () => {
    mockAppApiGet()
    await renderAppPage('home-page')
  })

  it('本番 App 配線でも settings 解決までは画面を出さず locale 属性を揃える', async () => {
    let resolveSettings!: (response: ReturnType<typeof mockLocaleApiResponse>) => void
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/settings') {
        return new Promise((resolve) => {
          resolveSettings = resolve
        })
      }
      if (url === '/v1/users/me/courses') return Promise.resolve(mockLocaleApiResponse([]))
      if (url === '/v1/threads') return Promise.resolve(mockLocaleApiResponse({ threads: [] }))
      return Promise.resolve(mockLocaleApiResponse([]))
    })

    render(<App />)

    expect(screen.queryByTestId('home-page')).not.toBeInTheDocument()
    await act(async () => {
      resolveSettings(mockLocaleApiResponse({ display_locale: 'en' }))
    })

    expect(await screen.findByTestId('home-page')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('/courses でコースを取得し最初のコースにリダイレクトする', async () => {
    window.history.pushState({}, '', '/courses')
    mockAppApiGet([
      { slug: 'ml-101', title: '機械学習入門', lectures: [] },
      { slug: 'dl-201', title: '深層学習応用', lectures: [] },
    ])
    await renderAppPage('course-page')
  })

  describe('changelog', () => {
    beforeEach(() => {
      useChangelogSeenStore.setState({ seenVersion: null })
    })

    it('/changelog でロードマップと更新履歴ページを表示する', async () => {
      window.history.pushState({}, '', '/changelog')
      mockAppApiGet()
      await renderAppPage('changelog-page')
    })

    it('未読アップデートをユーザーメニューで示し、/changelog を開くと既読として保存する', async () => {
      const user = userEvent.setup()
      mockAppApiGet()
      await renderAppPage('home-page')
      expect(screen.getByLabelText('未読のアップデートがあります')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /MSW モード/ }))
      expect(screen.getAllByLabelText('未読のアップデートがあります')).toHaveLength(2)

      await user.click(screen.getByRole('menuitem', { name: /アップデート情報/ }))

      await waitFor(() => {
        expect(screen.getByTestId('changelog-page')).toBeInTheDocument()
      })
      await waitFor(() => {
        expect(useChangelogSeenStore.getState().seenVersion).toBe(CHANGELOG_VERSION)
      })
      expect(screen.queryByLabelText('未読のアップデートがあります')).not.toBeInTheDocument()
    })
  })

  it('コースが0件の場合にエラーメッセージを表示する', async () => {
    window.history.pushState({}, '', '/courses')
    mockAppApiGet()

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('コースがありません')).toBeInTheDocument()
    })
  })

  it('API エラー時に ErrorFallback を表示する', { timeout: 15000 }, async () => {
    // Suppress console.error from ErrorBoundary
    vi.spyOn(console, 'error').mockImplementation(() => {})

    mockApiGet.mockRejectedValue(new Error('サーバーエラー'))

    render(<App />)

    // TanStack Query のデフォルトリトライ (3回) 完了後に ErrorBoundary がエラーを受け取る
    await waitFor(
      () => {
        expect(screen.getByText('Something went wrong')).toBeInTheDocument()
        expect(screen.getByText('An unexpected error occurred.')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
      },
      { timeout: 10000 }
    )
  })

  describe('ローカル demo-api モード (VITE_API_BASE_URL 設定 + Auth0 変数なし)', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
    })

    it('throw せずにホーム画面をレンダリングする', async () => {
      vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8001')

      mockAppApiGet()
      await renderAppPage('home-page')
    })
  })
})
