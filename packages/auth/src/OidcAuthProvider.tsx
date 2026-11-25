import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Auth0Context,
  initialContext,
  type AppState,
  type Auth0ContextInterface,
  type LogoutOptions,
  type RedirectLoginOptions,
  type User,
} from '@auth0/auth0-react'
import { UserManager, type User as OidcUser } from 'oidc-client-ts'

/** 期限まで残りがこれより短いアクセストークンは、使う前に取り直す（秒） */
const REFRESH_MARGIN_SECONDS = 60
/** ログアウトした印。次のログインでパスワードを求める */
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'

type AuthState = {
  isLoading: boolean
  user: User | undefined
  error: Error | undefined
}

export type OidcAuthProviderProps = {
  /** OIDC の発行元（discovery を引く起点。例: https://example.authkit.app） */
  authority: string
  /** 認可サーバーに登録した public client（PKCE）の client ID */
  clientId: string
  /** ログイン後に戻る URL。認可サーバーに登録したものと一致させる */
  redirectUri: string
  /** ログインから戻ったあとに、loginWithRedirect に渡した appState で呼ぶ */
  onRedirectCallback?: (appState?: AppState) => void
  children: ReactNode
}

/** 汎用 OIDC でログインし、呼び出し側の useAuth0() がそのまま動くよう Auth0 SDK と同じ形のコンテキストを提供する */
export function OidcAuthProvider({
  authority,
  clientId,
  redirectUri,
  onRedirectCallback,
  children,
}: OidcAuthProviderProps) {
  const userManager = useMemo(
    () =>
      new UserManager({
        authority,
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid profile email offline_access',
        // 取り直しは getAccessTokenSilently で必要になったときだけ行う
        automaticSilentRenew: false,
      }),
    [authority, clientId, redirectUri]
  )
  const [state, setState] = useState<AuthState>({
    isLoading: true,
    user: undefined,
    error: undefined,
  })
  const refreshing = useRef<Promise<OidcUser> | null>(null)
  const started = useRef(false)
  const onRedirectCallbackRef = useRef(onRedirectCallback)
  onRedirectCallbackRef.current = onRedirectCallback

  const refresh = useCallback((): Promise<OidcUser> => {
    // 並んだ呼び出しが別々に更新用トークンを使うと、入れ替わる認可サーバーでは後の呼び出しが失敗する
    refreshing.current ??= userManager.signinSilent().then(
      (user) => {
        refreshing.current = null
        if (!user) throw new Error('No session after refresh')
        return user
      },
      (error: unknown) => {
        refreshing.current = null
        throw error
      }
    )
    return refreshing.current
  }, [userManager])

  useEffect(() => {
    // StrictMode の二重実行で、使い切りの認可コードを 2 回交換しない
    if (started.current) return
    started.current = true

    const signIn = async (): Promise<OidcUser | null> => {
      const params = new URLSearchParams(window.location.search)
      if (params.has('state') && (params.has('code') || params.has('error'))) {
        try {
          const user = await userManager.signinRedirectCallback()
          return user
        } finally {
          // 成功しても失敗しても、使い終えた code / state を URL に残さない
          window.history.replaceState(window.history.state, '', window.location.pathname)
        }
      }
      const stored = await userManager.getUser()
      if (!stored || isUsable(stored)) return stored
      try {
        return await refresh()
      } catch {
        await userManager.removeUser()
        return null
      }
    }

    signIn().then(
      (user) => {
        setState({ isLoading: false, user: user ? toAuth0User(user) : undefined, error: undefined })
        if (user && user.state !== undefined) {
          onRedirectCallbackRef.current?.(user.state as AppState)
        }
      },
      (error: unknown) => {
        setState({ isLoading: false, user: undefined, error: toError(error) })
      }
    )
  }, [userManager, refresh])

  const getAccessTokenSilently = useCallback(async (): Promise<string> => {
    const stored = await userManager.getUser()
    if (stored && isUsable(stored)) return stored.access_token
    if (!stored?.refresh_token) throw loginRequired('No session')
    try {
      const user = await refresh()
      setState((s) => ({ ...s, user: toAuth0User(user) }))
      return user.access_token
    } catch (error: unknown) {
      throw loginRequired(error instanceof Error ? error.message : String(error))
    }
  }, [userManager, refresh])

  const loginWithRedirect = useCallback(
    async (options?: RedirectLoginOptions<AppState>): Promise<void> => {
      const promptLogin = readPromptLogin()
      clearPromptLogin()
      await userManager.signinRedirect(
        promptLogin ? { state: options?.appState, prompt: 'login' } : { state: options?.appState }
      )
    },
    [userManager]
  )

  const logout = useCallback(
    async (options?: LogoutOptions): Promise<void> => {
      try {
        await userManager.revokeTokens(['refresh_token'])
      } catch {
        // 取り消せなくても、この端末からはログアウトさせる（更新用トークンは消すので使われない）
      }
      await userManager.removeUser()
      markPromptLogin()
      const returnTo = options?.logoutParams?.returnTo ?? window.location.origin
      window.location.assign(returnTo)
    },
    [userManager]
  )

  const value = useMemo<Auth0ContextInterface>(
    () => ({
      ...initialContext,
      isLoading: state.isLoading,
      isAuthenticated: state.user !== undefined,
      user: state.user,
      error: state.error,
      // detailedResponse のオーバーロードは呼び出し側が使わないので、文字列を返す形だけ実装する
      getAccessTokenSilently:
        getAccessTokenSilently as Auth0ContextInterface['getAccessTokenSilently'],
      loginWithRedirect,
      logout,
    }),
    [state, getAccessTokenSilently, loginWithRedirect, logout]
  )

  return <Auth0Context.Provider value={value}>{children}</Auth0Context.Provider>
}

function isUsable(user: OidcUser): boolean {
  return !user.expired && (user.expires_in ?? 0) > REFRESH_MARGIN_SECONDS
}

/** 呼び出し側が読む項目（sub・表示名・メールアドレス）だけを Auth0 SDK の User に詰め替える */
function toAuth0User(user: OidcUser): User {
  const { sub, name, email, email_verified, picture } = user.profile
  return { sub, name, email, email_verified, picture }
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error))
}

/** Auth0 SDK と同じ形（error / error_description）のエラー。呼び出し側はこれでログインし直す */
function loginRequired(description: string): Error {
  return Object.assign(new Error(description), {
    error: 'login_required',
    error_description: description,
  })
}

// localStorage が使えない環境（プライベートブラウズ等）では、印を残さず通常のログインにする
function readPromptLogin(): boolean {
  try {
    return window.localStorage.getItem(PROMPT_LOGIN_KEY) === '1'
  } catch {
    return false
  }
}

function markPromptLogin(): void {
  try {
    window.localStorage.setItem(PROMPT_LOGIN_KEY, '1')
  } catch {
    // 印を残せなければ、次のログインは認可サーバーのログイン状態を使う
  }
}

function clearPromptLogin(): void {
  try {
    window.localStorage.removeItem(PROMPT_LOGIN_KEY)
  } catch {
    // 消せなくても次のログインでパスワードを求めるだけ
  }
}
