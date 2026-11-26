import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AuthError, LoginRequiredError, useAuth } from './auth'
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
      signinSilent: () => Promise.reject(sdk.failure),
      removeUser: () => Promise.resolve(),
    }
  }),
  OidcClient: vi.fn(function () {
    return { revokeToken: () => Promise.resolve() }
  }),
  WebStorageStateStore: vi.fn(),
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

  it('通信の失敗は、ログインし直しにせず network_error の AuthError にする', async () => {
    sdk.failure = new TypeError('Failed to fetch')

    const failure = getAccessToken()

    await expect(failure).rejects.toBeInstanceOf(AuthError)
    await expect(failure).rejects.not.toBeInstanceOf(LoginRequiredError)
    await expect(failure).rejects.toMatchObject({ code: 'network_error' })
  })

  it('ログインし直しを意味しない OAuth のエラーは、そのコードを持つ AuthError にし、送った本文（更新用トークン）を持ち出さない', async () => {
    sdk.failure = Object.assign(oauthError('temporarily_unavailable'), {
      form: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'secret-refresh' }),
    })

    const error: unknown = await getAccessToken().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(AuthError)
    expect(error).not.toBeInstanceOf(LoginRequiredError)
    expect(error).toMatchObject({ code: 'temporarily_unavailable' })
    expect(error).not.toHaveProperty('form')
    expect(error).not.toHaveProperty('cause')
  })

  it('OAuth のコードも通信の失敗でもない失敗は、unknown の AuthError にする', async () => {
    sdk.failure = new Error('something broke')

    await expect(getAccessToken()).rejects.toMatchObject({ code: 'unknown' })
  })
})
