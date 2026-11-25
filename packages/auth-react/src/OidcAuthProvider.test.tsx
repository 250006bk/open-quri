import { useEffect } from 'react'
import { act, render, screen } from '@testing-library/react'
import { AuthError, LoginRequiredError, useAuth, type Auth } from './auth'
import { OidcAuthProvider } from './OidcAuthProvider'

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
  storeUser: vi.fn(),
  removeUser: vi.fn(),
}))

const oidcClient = vi.hoisted(() => ({ revokeToken: vi.fn(), useRefreshToken: vi.fn() }))

vi.mock('oidc-client-ts', () => ({
  UserManager: vi.fn(function (settings: Record<string, unknown>) {
    userManager.settings = settings
    return userManager
  }),
  OidcClient: vi.fn(function () {
    return oidcClient
  }),
  // 取り直しの結果から利用者を組み立てるだけの、SDK の User の代わり
  User: vi.fn(function (this: object, args: object) {
    Object.assign(this, args)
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
    profile: { sub: 'user_01ABC', name: 'Ada', email: 'ada@example.com', picture: 'x' },
    ...overrides,
  }
}

/** 最後に描画したときの useAuth() の値。テストからメソッドを呼ぶのに使う */
let auth: Auth

function Probe() {
  const value = useAuth()
  useEffect(() => {
    auth = value
  })
  switch (value.status) {
    case 'loading':
      return <p>loading</p>
    case 'error':
      return <p>error: {value.error.message}</p>
    case 'unauthenticated':
      return <p>signed out</p>
    case 'authenticated':
      return <p>signed in as {value.user.email}</p>
  }
}

function renderProvider(onLoginComplete: (returnTo: string | undefined) => void = vi.fn()) {
  return render(
    <OidcAuthProvider
      authority={AUTHORITY}
      clientId={CLIENT_ID}
      redirectUri="https://app.example.com"
      onLoginComplete={onLoginComplete}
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
  userManager.storeUser.mockResolvedValue(undefined)
  oidcClient.revokeToken.mockResolvedValue(undefined)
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
    expect(auth).toMatchObject({
      status: 'authenticated',
      user: { sub: 'user_01ABC', name: 'Ada', email: 'ada@example.com' },
    })
  })

  it('セッションが無ければ未ログインになる', async () => {
    renderProvider()

    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  it('期限切れのセッションは更新用トークンで取り直す', async () => {
    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    oidcClient.useRefreshToken.mockResolvedValue(validUser({ access_token: 'access-2' }))

    renderProvider()

    expect(await screen.findByText('signed in as ada@example.com')).toBeInTheDocument()
    expect(oidcClient.useRefreshToken).toHaveBeenCalledTimes(1)
  })

  it('期限切れのセッションの取り直しを認可サーバーが拒んだら、セッションを消して未ログインにする', async () => {
    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    oidcClient.useRefreshToken.mockRejectedValue(
      Object.assign(new Error('refresh token expired'), { error: 'invalid_grant' })
    )

    renderProvider()

    expect(await screen.findByText('signed out')).toBeInTheDocument()
    expect(userManager.removeUser).toHaveBeenCalled()
  })

  it('期限切れのセッションの取り直しが通信の失敗なら、セッションを消さずにエラーにする', async () => {
    userManager.getUser.mockResolvedValue(validUser({ expired: true, expires_in: 0 }))
    oidcClient.useRefreshToken.mockRejectedValue(new TypeError('Failed to fetch'))

    renderProvider()

    expect(await screen.findByText('error: Failed to fetch')).toBeInTheDocument()
    expect(userManager.removeUser).not.toHaveBeenCalled()
  })
})

describe('ログインのコールバック', () => {
  it('URL の code と state で認可コードを交換し、URL から消して returnTo を渡す', async () => {
    window.history.replaceState(null, '', '/courses?code=abc&state=xyz')
    userManager.signinRedirectCallback.mockResolvedValue(
      validUser({ state: { returnTo: '/courses/1' } })
    )
    const onLoginComplete = vi.fn()

    renderProvider(onLoginComplete)

    expect(await screen.findByText('signed in as ada@example.com')).toBeInTheDocument()
    expect(userManager.signinRedirectCallback).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('')
    expect(window.location.pathname).toBe('/courses')
    expect(onLoginComplete).toHaveBeenCalledWith('/courses/1')
  })

  it('認可サーバーがエラーを返したら、そのコードと説明を持つ AuthError にする', async () => {
    window.history.replaceState(null, '', '/?error=access_denied&state=xyz')
    userManager.signinRedirectCallback.mockRejectedValue(
      Object.assign(new Error('The user denied access'), {
        error: 'access_denied',
        error_description: 'The user denied access',
      })
    )

    renderProvider()

    expect(await screen.findByText('error: The user denied access')).toBeInTheDocument()
    expect(auth.status).toBe('error')
    if (auth.status !== 'error') return
    expect(auth.error).toBeInstanceOf(AuthError)
    expect(auth.error.code).toBe('access_denied')
  })
})

describe('getAccessToken', () => {
  it('有効なアクセストークンをそのまま返す', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await expect(auth.getAccessToken()).resolves.toBe('access-1')
    expect(oidcClient.useRefreshToken).not.toHaveBeenCalled()
  })

  it('期限が近いトークンは取り直し、並んだ呼び出しの取り直しは 1 回にまとめる', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    userManager.getUser.mockResolvedValue(validUser({ expires_in: 30 }))
    oidcClient.useRefreshToken.mockResolvedValue(validUser({ access_token: 'access-2' }))

    const tokens = await Promise.all([
      auth.getAccessToken(),
      auth.getAccessToken(),
      auth.getAccessToken(),
    ])

    expect(tokens).toEqual(['access-2', 'access-2', 'access-2'])
    expect(oidcClient.useRefreshToken).toHaveBeenCalledTimes(1)
  })

  it('セッションが無ければ LoginRequiredError で失敗する', async () => {
    renderProvider()
    await screen.findByText('signed out')

    await expect(auth.getAccessToken()).rejects.toBeInstanceOf(LoginRequiredError)
    expect(oidcClient.useRefreshToken).not.toHaveBeenCalled()
  })
})

describe('login', () => {
  it('returnTo を state に載せて認可画面へ送る', async () => {
    renderProvider()
    await screen.findByText('signed out')

    await act(() => auth.login({ returnTo: '/courses/1' }))

    expect(userManager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/courses/1' } })
  })
})

describe('logout', () => {
  it('先にセッションを消してから更新用トークンを取り消し、サイトのトップへ移る', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout())

    expect(oidcClient.revokeToken).toHaveBeenCalledWith('refresh-1', 'refresh_token')
    expect(userManager.removeUser.mock.invocationCallOrder[0]).toBeLessThan(
      oidcClient.revokeToken.mock.invocationCallOrder[0]
    )
    expect(assign).toHaveBeenCalledWith(window.location.origin)
  })

  it('取り消しに失敗してもログアウトする', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    oidcClient.revokeToken.mockRejectedValue(new Error('network'))
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout())

    expect(userManager.removeUser).toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith(window.location.origin)
  })

  it('取り消し先が応答しなくても、3 秒で待つのをやめてサイトのトップへ移る', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    oidcClient.revokeToken.mockReturnValue(new Promise(() => {}))
    renderProvider()
    await screen.findByText('signed in as ada@example.com')
    vi.useFakeTimers()

    try {
      const loggingOut = auth.logout()
      await vi.advanceTimersByTimeAsync(2999)
      expect(userManager.removeUser).toHaveBeenCalled()
      expect(assign).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      await loggingOut
    } finally {
      vi.useRealTimers()
    }

    expect(assign).toHaveBeenCalledWith(window.location.origin)
  })

  it('ログアウトの次のログインだけパスワードを求める（認可サーバー側のログイン状態は残るため）', async () => {
    userManager.getUser.mockResolvedValue(validUser())
    renderProvider()
    await screen.findByText('signed in as ada@example.com')

    await act(() => auth.logout())
    await act(() => auth.login())
    await act(() => auth.login())

    expect(userManager.signinRedirect).toHaveBeenNthCalledWith(1, {
      state: { returnTo: undefined },
      prompt: 'login',
    })
    expect(userManager.signinRedirect).toHaveBeenNthCalledWith(2, {
      state: { returnTo: undefined },
    })
  })
})
