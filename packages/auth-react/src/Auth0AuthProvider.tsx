import { useCallback, useMemo, type ReactNode } from 'react'
import { Auth0Provider, useAuth0, type AppState } from '@auth0/auth0-react'
import { AuthContext, AuthError, LoginRequiredError, type Auth, type LoginOptions } from './auth'

/** Auth0 SDK がログインし直しを求めるときのエラーコード */
const LOGIN_REQUIRED_CODES = new Set(['login_required', 'consent_required'])

export type Auth0AuthProviderProps = Readonly<{
  /** Auth0 のテナントのドメイン（例: tenant.auth0.com） */
  domain: string
  clientId: string
  /** アクセストークンの宛先（aud） */
  audience: string
  /** ログイン後に戻る URL。Auth0 に登録したものと一致させる */
  redirectUri: string
  /** ログインから戻ったあとに、login に渡した returnTo で呼ぶ */
  onLoginComplete: (returnTo: string | undefined) => void
  children: ReactNode
}>

/** Auth0 でログインし、useAuth() に状態を渡す */
export function Auth0AuthProvider({
  domain,
  clientId,
  audience,
  redirectUri,
  onLoginComplete,
  children,
}: Auth0AuthProviderProps) {
  const onRedirectCallback = useCallback(
    (appState?: AppState) => onLoginComplete(appState?.returnTo),
    [onLoginComplete]
  )
  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{ redirect_uri: redirectUri, audience }}
      onRedirectCallback={onRedirectCallback}
    >
      <Auth0Bridge>{children}</Auth0Bridge>
    </Auth0Provider>
  )
}

function Auth0Bridge({ children }: Readonly<{ children: ReactNode }>) {
  const {
    isLoading,
    isAuthenticated,
    user,
    error,
    getAccessTokenSilently,
    loginWithRedirect,
    logout,
  } = useAuth0()

  const getAccessToken = useCallback(async (): Promise<string> => {
    try {
      return await getAccessTokenSilently()
    } catch (e: unknown) {
      const code = errorCode(e)
      if (code !== undefined && LOGIN_REQUIRED_CODES.has(code)) {
        throw new LoginRequiredError(e instanceof Error ? e.message : code, code)
      }
      throw e
    }
  }, [getAccessTokenSilently])

  const login = useCallback(
    (options?: LoginOptions) => loginWithRedirect({ appState: { returnTo: options?.returnTo } }),
    [loginWithRedirect]
  )

  const logoutToTop = useCallback(
    () => logout({ logoutParams: { returnTo: window.location.origin } }),
    [logout]
  )

  const value = useMemo<Auth>(() => {
    const actions = { getAccessToken, login, logout: logoutToTop }
    if (isLoading) return { status: 'loading', ...actions }
    if (error) {
      return {
        status: 'error',
        error: new AuthError(errorCode(error) ?? error.name, error.message),
        ...actions,
      }
    }
    if (isAuthenticated && user?.sub) {
      return {
        status: 'authenticated',
        user: { sub: user.sub, name: user.name, email: user.email },
        ...actions,
      }
    }
    return { status: 'unauthenticated', ...actions }
  }, [isLoading, isAuthenticated, user, error, getAccessToken, login, logoutToTop])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Auth0 SDK のエラーが持つ OAuth のエラーコード（error プロパティ） */
function errorCode(e: unknown): string | undefined {
  if (typeof e === 'object' && e !== null && 'error' in e && typeof e.error === 'string') {
    return e.error
  }
  return undefined
}
