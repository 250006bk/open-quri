import { act } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const mockApiGet = vi.fn()
const mockApiPut = vi.fn()

vi.mock('@/lib/api', () => ({
  api: {
    GET: (...args: unknown[]) => mockApiGet(...args),
    PUT: (...args: unknown[]) => mockApiPut(...args),
  },
  createAuthenticatedClient: () => ({
    GET: (...args: unknown[]) => mockApiGet(...args),
    PUT: (...args: unknown[]) => mockApiPut(...args),
  }),
}))

// AppRoutes は各ページを eager import するため、実体を読み込むと重い依存
// （react-pdf 等）が node 環境で解決できず失敗する。App.test.tsx と同様に全ページを mock する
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

vi.mock('@/pages/QuizResultDetailPage', () => ({
  default: () => <div data-testid="quiz-result-detail-page">QuizResultDetailPage</div>,
}))

// Auth0Provider の実処理（PKCE / トークン交換）を避け、渡された onRedirectCallback を
// 直接呼び出せるようにするための最小フェイク
let capturedOnRedirectCallback: ((appState?: { returnTo?: string }) => void) | undefined

vi.mock('@auth0/auth0-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@auth0/auth0-react')>()
  return {
    ...actual,
    Auth0Provider: ({
      children,
      onRedirectCallback,
    }: {
      children: React.ReactNode
      onRedirectCallback?: (appState?: { returnTo?: string }) => void
    }) => {
      capturedOnRedirectCallback = onRedirectCallback
      return children
    },
    useAuth0: () => ({
      isAuthenticated: true,
      isLoading: false,
      error: undefined,
      user: { name: 'Test User' },
      loginWithRedirect: vi.fn(),
      logout: vi.fn(),
      getAccessTokenSilently: vi.fn().mockResolvedValue('mock-access-token'),
    }),
  }
})

function mockResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status, headers: { 'Content-Length': '1' } }),
  }
}

describe('App (auth0 モード) — ログイン後のディープリンク復帰', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    capturedOnRedirectCallback = undefined
    // Auth0 の redirect_uri は window.location.origin のため、コールバック直前は '/' に着地している
    window.history.pushState({}, '', '/')
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8001')
    vi.stubEnv('VITE_AUTH0_DOMAIN', 'example.auth0.com')
    vi.stubEnv('VITE_AUTH0_CLIENT_ID', 'client-id')
    vi.stubEnv('VITE_AUTH0_AUDIENCE', 'https://api.example.com')
    mockApiPut.mockResolvedValue(mockResponse({ external_id: 'user-1' }))
    mockApiGet.mockResolvedValue(mockResponse([]))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('appState.returnTo が指すディープリンクへ復帰する', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })
    expect(capturedOnRedirectCallback).toBeDefined()

    act(() => {
      capturedOnRedirectCallback?.({ returnTo: '/courses/ml-101' })
    })

    await waitFor(() => {
      expect(screen.getByTestId('course-page')).toBeInTheDocument()
    })
    expect(window.location.pathname).toBe('/courses/ml-101')
  })

  it('appState.returnTo が外部 URL の場合はルートに留まる（オープンリダイレクト対策）', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })

    act(() => {
      capturedOnRedirectCallback?.({ returnTo: 'https://evil.example.com' })
    })

    expect(screen.getByTestId('home-page')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })
})
