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

// AppRoutes が eager import する react-pdf などは node 環境で解決できないため、全ページを mock する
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

// PKCE やトークン交換を避け、渡された onLoginComplete を直接呼べるようにする
let capturedOnLoginComplete: ((returnTo: string | undefined) => void) | undefined

vi.mock('@quri/auth-react/auth0', () => ({
  Auth0AuthProvider: ({
    children,
    onLoginComplete,
  }: {
    children: React.ReactNode
    onLoginComplete: (returnTo: string | undefined) => void
  }) => {
    capturedOnLoginComplete = onLoginComplete
    return children
  },
}))

// OIDC の discovery やトークン交換をせず、渡された設定と onLoginComplete を捕まえる
let capturedOidcProps:
  | {
      authority: string
      clientId: string
      redirectUri: string
      onLoginComplete: (returnTo: string | undefined) => void
    }
  | undefined

vi.mock('@quri/auth-react/oidc', () => ({
  OidcAuthProvider: ({
    children,
    ...props
  }: {
    children: React.ReactNode
    authority: string
    clientId: string
    redirectUri: string
    onLoginComplete: (returnTo: string | undefined) => void
  }) => {
    capturedOidcProps = props
    return children
  },
}))

vi.mock('@quri/auth-react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@quri/auth-react')>()),
  useAuth: () => ({
    status: 'authenticated',
    user: { sub: 'user-1', name: 'Test User' },
    getAccessToken: vi.fn().mockResolvedValue('mock-access-token'),
    login: vi.fn(),
    logout: vi.fn(),
  }),
}))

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
    capturedOnLoginComplete = undefined
    // redirect_uri は window.location.origin のため、コールバック直前は '/' に着地している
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

  it('returnTo が指すディープリンクへ復帰する', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })
    expect(capturedOnLoginComplete).toBeDefined()

    act(() => {
      capturedOnLoginComplete?.('/courses/ml-101')
    })

    await waitFor(() => {
      expect(screen.getByTestId('course-page')).toBeInTheDocument()
    })
    expect(window.location.pathname).toBe('/courses/ml-101')
  })

  it('returnTo が外部 URL の場合はルートに留まる（オープンリダイレクト対策）', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })

    act(() => {
      capturedOnLoginComplete?.('https://evil.example.com')
    })

    expect(screen.getByTestId('home-page')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })
})

describe('App (oidc モード)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    capturedOnLoginComplete = undefined
    capturedOidcProps = undefined
    window.history.pushState({}, '', '/')
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8001')
    vi.stubEnv('VITE_OIDC_AUTHORITY', 'https://example.authkit.app')
    vi.stubEnv('VITE_OIDC_CLIENT_ID', 'client_01QURI')
    mockApiPut.mockResolvedValue(mockResponse({ external_id: 'user-1' }))
    mockApiGet.mockResolvedValue(mockResponse([]))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('OIDC の発行元と client ID で OidcAuthProvider を組み、Auth0 は使わない', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })
    expect(capturedOidcProps).toMatchObject({
      authority: 'https://example.authkit.app',
      clientId: 'client_01QURI',
      redirectUri: window.location.origin,
    })
    expect(capturedOnLoginComplete).toBeUndefined()
  })

  it('returnTo が指すディープリンクへ復帰する', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })

    act(() => {
      capturedOidcProps?.onLoginComplete('/courses/ml-101')
    })

    await waitFor(() => {
      expect(screen.getByTestId('course-page')).toBeInTheDocument()
    })
  })

  it('OIDC の変数が欠けていれば、欠けた変数名を示して止める', () => {
    vi.stubEnv('VITE_OIDC_AUTHORITY', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => render(<App />)).toThrow('VITE_OIDC_AUTHORITY')
  })
})
