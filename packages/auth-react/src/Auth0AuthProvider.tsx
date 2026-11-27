import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Auth0Provider, useAuth0, type AppState } from '@auth0/auth0-react'
import { AuthContext, AuthError, type Auth, type LoginOptions } from './auth'
import { toAuthError } from './authErrors'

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
  // login / logout は待てない契約なので、Auth0 SDK の失敗はここで受けて status に出す
  const [actionError, setActionError] = useState<AuthError | null>(null)

  const getAccessToken = useCallback(async (): Promise<string> => {
    try {
      return await getAccessTokenSilently()
    } catch (e: unknown) {
      throw toAuth0AuthError(e)
    }
  }, [getAccessTokenSilently])

  const login = useCallback(
    (options?: LoginOptions) => {
      loginWithRedirect({ appState: { returnTo: options?.returnTo } }).catch((e: unknown) =>
        setActionError(toAuth0AuthError(e))
      )
    },
    [loginWithRedirect]
  )

  const logoutToTop = useCallback(() => {
    logout({ logoutParams: { returnTo: window.location.origin } }).catch((e: unknown) =>
      setActionError(toAuth0AuthError(e))
    )
  }, [logout])

  const value = useMemo<Auth>(() => {
    const actions = { getAccessToken, login, logout: logoutToTop }
    if (actionError) return { status: 'error', error: actionError, ...actions }
    if (isLoading) return { status: 'loading', ...actions }
    if (error) return { status: 'error', error: toAuth0AuthError(error), ...actions }
    if (isAuthenticated && user?.sub) {
      return {
        status: 'authenticated',
        user: { sub: user.sub, name: user.name, email: user.email },
        ...actions,
      }
    }
    return { status: 'unauthenticated', ...actions }
  }, [actionError, isLoading, isAuthenticated, user, error, getAccessToken, login, logoutToTop])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** auth0-spa-js の fetchWithTimeout が時間切れで投げる Error のメッセージ（コードも名前も持たない） */
const AUTH0_FETCH_TIMEOUT_MESSAGE = "Timeout when executing 'fetch'"

/** Auth0 SDK の時間切れは、OAuth のコード timeout（iframe）か素の Error（fetch）で届くので、network_error にそろえる */
function toAuth0AuthError(error: unknown): AuthError {
  if (isAuth0Timeout(error)) return new AuthError('network_error', error.message)
  return toAuthError(error)
}

function isAuth0Timeout(error: unknown): error is Error {
  if (!(error instanceof Error)) return false
  if ('error' in error && error.error === 'timeout') return true
  return error.message === AUTH0_FETCH_TIMEOUT_MESSAGE
}
