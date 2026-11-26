import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useAuth, AuthError, LoginRequiredError } from './auth'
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

/** 本物の Auth0 SDK のエラークラス（このファイルでは SDK を差し替えているので、元のものを読む） */
function auth0Sdk() {
  return vi.importActual<typeof import('@auth0/auth0-react')>('@auth0/auth0-react')
}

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
  loginWithRedirect.mockResolvedValue(undefined)
  logout.mockResolvedValue(undefined)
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

describe('getAccessToken（失敗の分類は getAccessToken.contract.test.tsx）', () => {
  it('Auth0 のアクセストークンを返す', async () => {
    getAccessTokenSilently.mockResolvedValue('token-1')

    await expect(renderAuth().current.getAccessToken()).resolves.toBe('token-1')
  })

  it.each([
    [
      'iframe の時間切れ（auth0-spa-js の TimeoutError）',
      async () => new (await auth0Sdk()).TimeoutError(),
    ],
    // fetchWithTimeout は書き出されていないので、同じ形（メッセージだけの Error）を作る
    ['fetch の時間切れ', async () => new Error("Timeout when executing 'fetch'")],
  ])('%s は、ログインし直しにせず network_error にする', async (_, makeError) => {
    getAccessTokenSilently.mockRejectedValue(await makeError())

    const failure = renderAuth().current.getAccessToken()

    await expect(failure).rejects.toMatchObject({ code: 'network_error' })
    await expect(failure).rejects.not.toBeInstanceOf(LoginRequiredError)
  })

  // 通常の起動では iframe の時間切れは SDK の中で捕まり、ここまで届くのはログインから戻ったときの認可コード交換（fetch）の時間切れ
  it('ログインから戻ったときの認可コード交換が時間切れなら、status の error も network_error にする', () => {
    setAuth0State({ error: new Error("Timeout when executing 'fetch'") })

    expect(renderAuth().current).toMatchObject({
      status: 'error',
      error: { code: 'network_error' },
    })
  })
})

describe('login / logout', () => {
  it('login は returnTo を appState に載せる', () => {
    renderAuth().current.login({ returnTo: '/courses/1' })

    expect(loginWithRedirect).toHaveBeenCalledWith({ appState: { returnTo: '/courses/1' } })
  })

  it('logout はサイトのトップへ戻す', () => {
    renderAuth().current.logout()

    expect(logout).toHaveBeenCalledWith({ logoutParams: { returnTo: window.location.origin } })
  })

  it.each(['login', 'logout'] as const)(
    '%s を始められなければ、失敗を返さず status を error にする',
    async (action) => {
      loginWithRedirect.mockRejectedValue(new TypeError('Failed to fetch'))
      logout.mockRejectedValue(new TypeError('Failed to fetch'))
      setAuth0State({ isAuthenticated: true, user: { sub: 'auth0|1' } })
      const result = renderAuth()

      act(() => result.current[action]())

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'error', error: { code: 'network_error' } })
      )
    }
  )
})

describe('useAuth', () => {
  it('プロバイダの外で使うと例外にする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useAuth())).toThrow('AuthProvider')
  })
})
