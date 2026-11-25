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

// AppRoutes が eager import する重いページ（react-pdf 等）を避けるため、全ページを mock する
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

// discovery やトークン交換をせず、渡された設定と onRedirectCallback を捕まえる最小フェイク
let capturedProps:
  | {
      authority: string
      clientId: string
      redirectUri: string
      onRedirectCallback?: (appState?: { returnTo?: string }) => void
    }
  | undefined

vi.mock('@quri/auth', () => ({
  OidcAuthProvider: ({
    children,
    ...props
  }: {
    children: React.ReactNode
    authority: string
    clientId: string
    redirectUri: string
    onRedirectCallback?: (appState?: { returnTo?: string }) => void
  }) => {
    capturedProps = props
    return children
  },
}))

vi.mock('@auth0/auth0-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@auth0/auth0-react')>()
  return {
    ...actual,
    Auth0Provider: () => {
      throw new Error('oidc モードでは Auth0Provider を使わない')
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

describe('App (oidc モード)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    capturedProps = undefined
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

  it('OIDC の発行元と client ID で OidcAuthProvider を組み、ログイン後はサイトのトップに戻す', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })
    expect(capturedProps).toMatchObject({
      authority: 'https://example.authkit.app',
      clientId: 'client_01QURI',
      redirectUri: window.location.origin,
    })
  })

  it('appState.returnTo が指すディープリンクへ復帰する', async () => {
    render(<App />)

    await waitFor(() => {
      expect(screen.getByTestId('home-page')).toBeInTheDocument()
    })

    act(() => {
      capturedProps?.onRedirectCallback?.({ returnTo: '/courses/ml-101' })
    })

    await waitFor(() => {
      expect(screen.getByTestId('course-page')).toBeInTheDocument()
    })
    expect(window.location.pathname).toBe('/courses/ml-101')
  })

  it('OIDC の変数が欠けていれば、欠けた変数名を示して止める', () => {
    vi.stubEnv('VITE_OIDC_AUTHORITY', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => render(<App />)).toThrow('VITE_OIDC_AUTHORITY')
  })
})
