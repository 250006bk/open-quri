import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { LoginRequiredError, useAuth } from './auth'
import { Auth0AuthProvider } from './Auth0AuthProvider'
import { OidcAuthProvider } from './OidcAuthProvider'

// useAuth() の getAccessToken の失敗の分類を、Auth0 と OIDC の両方の実装に同じ期待で当てる

const sdk = vi.hoisted(() => ({ failure: undefined as unknown }))

vi.mock('@auth0/auth0-react', () => ({
  Auth0Provider: ({ children }: { children: ReactNode }) => children,
  useAuth0: () => ({
    isLoading: false,
    isAuthenticated: true,
    user: { sub: 'auth0|1' },
    error: undefined,
    getAccessTokenSilently: () => Promise.reject(sdk.failure),
    loginWithRedirect: vi.fn(),
    logout: vi.fn(),
  }),
}))

vi.mock('oidc-client-ts', () => ({
  UserManager: vi.fn(function () {
    return {
      // 期限が近いので、getAccessToken は更新用トークンで取り直そうとする
      getUser: () =>
        Promise.resolve({
          access_token: 'old',
          refresh_token: 'refresh',
          expires_in: 10,
          expired: false,
          profile: { sub: 'user_01' },
        }),
      removeUser: () => Promise.resolve(),
      storeUser: () => Promise.resolve(),
    }
  }),
  OidcClient: vi.fn(function () {
    return {
      useRefreshToken: () => Promise.reject(sdk.failure),
      revokeToken: () => Promise.resolve(),
    }
  }),
  // 取り直しの結果から利用者を組み立てるだけの、SDK の User の代わり
  User: vi.fn(function (this: object, args: object) {
    Object.assign(this, args)
  }),
}))

const implementations = [
  {
    name: 'Auth0AuthProvider',
    wrapper: ({ children }: { children: ReactNode }) => (
      <Auth0AuthProvider
        domain="tenant.auth0.com"
        clientId="client"
        audience="https://api.example.com"
        redirectUri="https://app.example.com"
        onLoginComplete={vi.fn()}
      >
        {children}
      </Auth0AuthProvider>
    ),
  },
  {
    name: 'OidcAuthProvider',
    wrapper: ({ children }: { children: ReactNode }) => (
      <OidcAuthProvider
        authority="https://example.authkit.app"
        clientId="client_01"
        redirectUri="https://app.example.com"
        onLoginComplete={vi.fn()}
      >
        {children}
      </OidcAuthProvider>
    ),
  },
]

/** 認可サーバーが返す OAuth のエラー応答（SDK は error プロパティにコードを載せる） */
function oauthError(code: string) {
  return Object.assign(new Error(`${code} returned`), { error: code })
}

describe.each(implementations)('$name の getAccessToken', ({ wrapper }) => {
  async function getAccessToken() {
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.status).not.toBe('loading'))
    return result.current.getAccessToken()
  }

  it.each(['login_required', 'consent_required', 'interaction_required', 'invalid_grant'])(
    '認可サーバーが %s を返したら、そのコードを持つ LoginRequiredError にする',
    async (code) => {
      sdk.failure = oauthError(code)

      const failure = getAccessToken()

      await expect(failure).rejects.toBeInstanceOf(LoginRequiredError)
      await expect(failure).rejects.toMatchObject({ code })
    }
  )

  it('通信の失敗は、ログインし直しにせず元の失敗のまま返す', async () => {
    const networkFailure = new TypeError('Failed to fetch')
    sdk.failure = networkFailure

    await expect(getAccessToken()).rejects.toBe(networkFailure)
  })

  it('ログインし直しを意味しない OAuth のエラー（server_error）も元の失敗のまま返す', async () => {
    const serverError = oauthError('server_error')
    sdk.failure = serverError

    await expect(getAccessToken()).rejects.toBe(serverError)
  })
})
