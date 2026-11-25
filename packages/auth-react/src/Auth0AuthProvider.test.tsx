import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { LoginRequiredError, useAuth, AuthError } from './auth'
import { Auth0AuthProvider } from './Auth0AuthProvider'

const auth0 = vi.hoisted(() => ({
  providerProps: undefined as Record<string, unknown> | undefined,
  state: {} as Record<string, unknown>,
}))

vi.mock('@auth0/auth0-react', () => ({
  Auth0Provider: ({ children, ...props }: { children: ReactNode }) => {
    auth0.providerProps = props
    return children
  },
  useAuth0: () => auth0.state,
}))

const loginWithRedirect = vi.fn()
const logout = vi.fn()
const getAccessTokenSilently = vi.fn()

function setAuth0State(overrides: Record<string, unknown>) {
  auth0.state = {
    isLoading: false,
    isAuthenticated: false,
    user: undefined,
    error: undefined,
    loginWithRedirect,
    logout,
    getAccessTokenSilently,
    ...overrides,
  }
}

const onLoginComplete = vi.fn()

function renderAuth() {
  return renderHook(() => useAuth(), {
    wrapper: ({ children }) => (
      <Auth0AuthProvider
        domain="tenant.auth0.com"
        clientId="client-id"
        audience="https://api.example.com"
        redirectUri="https://app.example.com"
        onLoginComplete={onLoginComplete}
      >
        {children}
      </Auth0AuthProvider>
    ),
  }).result
}

beforeEach(() => {
  vi.clearAllMocks()
  setAuth0State({})
})

describe('Auth0Provider への設定', () => {
  it('テナント・client ID・audience・戻り先を渡す', () => {
    renderAuth()

    expect(auth0.providerProps).toMatchObject({
      domain: 'tenant.auth0.com',
      clientId: 'client-id',
      authorizationParams: {
        redirect_uri: 'https://app.example.com',
        audience: 'https://api.example.com',
      },
    })
  })

  it('ログインから戻ったら、login に渡した returnTo で onLoginComplete を呼ぶ', () => {
    renderAuth()

    const onRedirectCallback = auth0.providerProps?.onRedirectCallback as (appState?: {
      returnTo?: string
    }) => void
    onRedirectCallback({ returnTo: '/courses/1' })

    expect(onLoginComplete).toHaveBeenCalledWith('/courses/1')
  })
})

describe('状態', () => {
  it('読み込み中', () => {
    setAuth0State({ isLoading: true })

    expect(renderAuth().current.status).toBe('loading')
  })

  it('未ログイン', () => {
    expect(renderAuth().current.status).toBe('unauthenticated')
  })

  it('ログイン済みなら sub・名前・メールアドレスだけを返す', () => {
    setAuth0State({
      isAuthenticated: true,
      user: { sub: 'auth0|1', name: 'Ada', email: 'ada@example.com', picture: 'x' },
    })

    expect(renderAuth().current).toMatchObject({
      status: 'authenticated',
      user: { sub: 'auth0|1', name: 'Ada', email: 'ada@example.com' },
    })
    expect(renderAuth().current).not.toHaveProperty('user.picture')
  })

  it('ログインに失敗したら、Auth0 のエラーコードを持つ AuthError にする', () => {
    setAuth0State({
      error: Object.assign(new Error('Invalid state'), { error: 'invalid_state' }),
    })

    const current = renderAuth().current
    expect(current.status).toBe('error')
    if (current.status !== 'error') return
    expect(current.error).toBeInstanceOf(AuthError)
    expect(current.error.code).toBe('invalid_state')
    expect(current.error.message).toBe('Invalid state')
  })
})

describe('getAccessToken', () => {
  it('Auth0 のアクセストークンを返す', async () => {
    getAccessTokenSilently.mockResolvedValue('token-1')

    await expect(renderAuth().current.getAccessToken()).resolves.toBe('token-1')
  })

  it.each(['login_required', 'consent_required'])(
    'Auth0 が %s を返したら LoginRequiredError にする',
    async (code) => {
      getAccessTokenSilently.mockRejectedValue(Object.assign(new Error(code), { error: code }))

      const failure = renderAuth().current.getAccessToken()
      await expect(failure).rejects.toBeInstanceOf(LoginRequiredError)
      await expect(failure).rejects.toMatchObject({ code })
    }
  )

  it('それ以外の失敗（通信など）はそのまま返す', async () => {
    const failure = new TypeError('Failed to fetch')
    getAccessTokenSilently.mockRejectedValue(failure)

    await expect(renderAuth().current.getAccessToken()).rejects.toBe(failure)
  })
})

describe('login / logout', () => {
  it('login は returnTo を appState に載せる', async () => {
    await renderAuth().current.login({ returnTo: '/courses/1' })

    expect(loginWithRedirect).toHaveBeenCalledWith({ appState: { returnTo: '/courses/1' } })
  })

  it('logout はサイトのトップへ戻す', async () => {
    await renderAuth().current.logout()

    expect(logout).toHaveBeenCalledWith({ logoutParams: { returnTo: window.location.origin } })
  })
})

describe('useAuth', () => {
  it('プロバイダの外で使うと例外にする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useAuth())).toThrow('AuthProvider')
  })
})
