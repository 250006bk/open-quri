import { useEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { useAuth0, type Auth0ContextInterface } from '@auth0/auth0-react'
import { OidcAuthProvider } from './OidcAuthProvider'

// UserManager を差し替え、useAuth0() から Auth0 SDK と同じ形で読めることを確かめる

type FakeUser = {
  access_token: string
  refresh_token?: string
  expires_in?: number
  expired?: boolean
  profile: Record<string, unknown>
  state?: unknown
}

const userManager = vi.hoisted(() => ({
  settings: undefined as Record<string, unknown> | undefined,
  getUser: vi.fn(),
  signinRedirect: vi.fn(),
  signinRedirectCallback: vi.fn(),
  signinSilent: vi.fn(),
  removeUser: vi.fn(),
  revokeTokens: vi.fn(),
}))

vi.mock('oidc-client-ts', () => ({
  UserManager: vi.fn(function (settings: Record<string, unknown>) {
    userManager.settings = settings
    return userManager
  }),
}))

const AUTHORITY = 'https://example-staging.authkit.app'
const CLIENT_ID = 'client_01QURI'

function validUser(overrides: Partial<FakeUser> = {}): FakeUser {
  return {
    access_token: 'access-1',
    refresh_token: 'refresh-1',
    expires_in: 300,
    expired: false,
    profile: { sub: 'user_01ABC', name: 'Ada', email: 'ada@example.com' },
    ...overrides,
  }
}

/** 最後に描画したときのコンテキスト。テストからメソッドを呼ぶのに使う */
let auth: Auth0ContextInterface

function Probe() {
  const context = useAuth0()
  useEffect(() => {
    auth = context
  })
  if (context.isLoading) return <p>loading</p>
  if (context.error) return <p>error: {context.error.message}</p>
  return <p>{context.isAuthenticated ? `signed in as ${context.user?.email}` : 'signed out'}</p>
}

function renderProvider(onRedirectCallback?: (appState?: unknown) => void) {
  return render(
    <OidcAuthProvider
      authority={AUTHORITY}
      clientId={CLIENT_ID}
      redirectUri="https://app.example.com"
      onRedirectCallback={onRedirectCallback}
    >
      <Probe />
    </OidcAuthProvider>
  )
}

const assign = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  userManager.getUser.mockResolvedValue(null)
  userManager.removeUser.mockResolvedValue(undefined)
  userManager.revokeTokens.mockResolvedValue(undefined)
  userManager.signinRedirect.mockResolvedValue(undefined)
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
  // jsdom の location.assign は差し替えられないので assign だけ横取りし、URL は本物から読む
  const realLocation = window.location
  vi.stubGlobal('location', {
    get href() {
      return realLocation.href
    },
    get origin() {
      return realLocation.origin
    },
    get pathname() {
      return realLocation.pathname
    },
    get search() {
      return realLocation.search
    },
    assign,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('設定', () => {
  it('認可コードフロー（PKCE）で、更新用トークンを含むスコープを要求する', async () => {
    renderProvider()
    await screen.findByText('signed out')

    expect(userManager.settings).toMatchObject({
      authority: AUTHORITY,
      client_id: CLIENT_ID,
      redirect_uri: 'https://app.example.com',
      response_type: 'code',
      scope: 'openid profile email offline_access',
      automaticSilentRenew: false,
    })
  })
})

describe('起動時のセッション', () => {
  it('保存済みのセッションがあればログイン済みとして利用者を返す', async () => {
    userManager.getUser.mockResolvedValue(validUser())

    renderProvider()

    expect(await screen.findByText('signed in as ada@example.com')).toBeInTheDocument()
    expect(auth.user).toMatchObject({ sub: 'user_01ABC', name: 'Ada' })
  })

  it('セッションが無ければ未ログインになる', async () => {
    renderProvider()

    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  it('期限切れのセッションは更新用トークンで取り直す', async () => {
    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    userManager.signinSilent.mockResolvedValue(validUser({ access_token: 'access-2' }))

    renderProvider()

    expect(await screen.findByText('signed in as ada@example.com')).toBeInTheDocument()
    expect(userManager.signinSilent).toHaveBeenCalledTimes(1)
  })

  it('期限切れのセッションを取り直せなければ未ログインにする', async () => {
    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    userManager.signinSilent.mockRejectedValue(new Error('invalid_grant'))

    renderProvider()

    expect(await screen.findByText('signed out')).toBeInTheDocument()
    expect(userManager.removeUser).toHaveBeenCalled()
  })
})

describe('ログインのコールバック', () => {
  it('URL の code と state で認可コードを交換し、URL から消して appState を渡す', async () => {
    window.history.replaceState(null, '', '/courses?code=abc&state=xyz')
    userManager.signinRedirectCallback.mockResolvedValue(
      validUser({ state: { returnTo: '/courses/1' } })
    )
    const onRedirectCallback = vi.fn()

    renderProvider(onRedirectCallback)

    expect(await screen.findByText('signed in as ada@example.com')).toBeInTheDocument()
    expect(userManager.signinRedirectCallback).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('')
    expect(window.location.pathname).toBe('/courses')
    expect(onRedirectCallback).toHaveBeenCalledWith({ returnTo: '/courses/1' })
  })

  it('認可サーバーがエラーを返したら error に code と説明を載せる', async () => {
    window.history.replaceState(null, '', '/?error=access_denied&state=xyz')
    userManager.signinRedirectCallback.mockRejectedValue(
      Object.assign(new Error('The user denied access'), {
        error: 'access_denied',
        error_description: 'The user denied access',
      })
    )

    renderProvider()

    expect(await screen.findByText('error: The user denied access')).toBeInTheDocument()
    expect(auth.error).toMatchObject({ error: 'access_denied' })
    expect(auth.isAuthenticated).toBe(false)
  })
})

describe('getAccessTokenSilently', () => {
  it('有効なアクセストークンをそのまま返す', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await expect(auth.getAccessTokenSilently()).resolves.toBe('access-1')
    expect(userManager.signinSilent).not.toHaveBeenCalled()
  })

  it('期限が近いトークンは取り直し、並んだ呼び出しの取り直しは 1 回にまとめる', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    userManager.getUser.mockResolvedValue(validUser({ expires_in: 30 }))
    userManager.signinSilent.mockResolvedValue(validUser({ access_token: 'access-2' }))

    const tokens = await Promise.all([
      auth.getAccessTokenSilently(),
      auth.getAccessTokenSilently(),
      auth.getAccessTokenSilently(),
    ])

    expect(tokens).toEqual(['access-2', 'access-2', 'access-2'])
    expect(userManager.signinSilent).toHaveBeenCalledTimes(1)
  })

  it('取り直せなければ Auth0 SDK と同じ login_required で失敗する', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    userManager.signinSilent.mockRejectedValue(new Error('invalid_grant'))

    await expect(auth.getAccessTokenSilently()).rejects.toMatchObject({ error: 'login_required' })
  })

  it('セッションが無ければ login_required で失敗する', async () => {
    renderProvider()
    await screen.findByText('signed out')

    await expect(auth.getAccessTokenSilently()).rejects.toMatchObject({ error: 'login_required' })
    expect(userManager.signinSilent).not.toHaveBeenCalled()
  })
})

describe('loginWithRedirect', () => {
  it('appState を state に載せて認可画面へ送る', async () => {
    renderProvider()
    await screen.findByText('signed out')

    await act(() => auth.loginWithRedirect({ appState: { returnTo: '/courses/1' } }))

    expect(userManager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/courses/1' } })
  })
})

describe('logout', () => {
  it('更新用トークンを取り消してセッションを消し、returnTo へ移る', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout({ logoutParams: { returnTo: 'https://app.example.com' } }))

    expect(userManager.revokeTokens).toHaveBeenCalledWith(['refresh_token'])
    expect(userManager.removeUser).toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith('https://app.example.com')
  })

  it('取り消しに失敗してもログアウトする', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    userManager.revokeTokens.mockRejectedValue(new Error('network'))
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout())

    expect(userManager.removeUser).toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith(window.location.origin)
  })

  it('ログアウトの次のログインだけパスワードを求める（AuthKit 側のログイン状態は残るため）', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout())
    await act(() => auth.loginWithRedirect())
    await act(() => auth.loginWithRedirect())

    expect(userManager.signinRedirect).toHaveBeenNthCalledWith(1, {
      state: undefined,
      prompt: 'login',
    })
    expect(userManager.signinRedirect).toHaveBeenNthCalledWith(2, { state: undefined })
  })
})
