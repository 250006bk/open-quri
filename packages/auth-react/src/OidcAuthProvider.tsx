import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { OidcClient, UserManager, type User as OidcUser } from 'oidc-client-ts'
import {
  AuthContext,
  AuthError,
  LoginRequiredError,
  type Auth,
  type AuthState,
  type AuthUser,
  type LoginOptions,
} from './auth'
import { classifyTokenFailure, oauthErrorCode } from './loginRequired'

/** 期限まで残りがこれより短いアクセストークンは、使う前に取り直す（秒） */
const REFRESH_MARGIN_SECONDS = 60
/** 更新用トークンの取り消しを待つ上限（ミリ秒）。oidc-client-ts の取り消しは時間切れを持たない */
const REVOKE_TIMEOUT_MS = 3000
/** discovery・トークンの要求を打ち切る秒数。oidc-client-ts は既定では打ち切らない */
const REQUEST_TIMEOUT_SECONDS = 10
/** ログアウトした印。次のログインでパスワードを求める */
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'
/** ログアウトの仕上げを、移った先のページに頼む印（タブごと） */
const LOGOUT_PENDING_KEY = 'quri.auth.logout-pending'

/** login で認可サーバーに預け、戻ってきたときに受け取る値 */
type SigninState = { returnTo?: string }

export type OidcAuthProviderProps = Readonly<{
  /** OIDC の発行元（discovery を引く起点。例: https://example.authkit.app） */
  authority: string
  /** 認可サーバーに登録した public client（PKCE）の client ID */
  clientId: string
  /** ログイン後に戻る URL。認可サーバーに登録したものと一致させる */
  redirectUri: string
  /** ログインから戻ったあとに、login に渡した returnTo で呼ぶ */
  onLoginComplete: (returnTo: string | undefined) => void
  children: ReactNode
}>

/** 汎用 OIDC の認可コードフロー（PKCE）でログインし、useAuth() に状態を渡す */
export function OidcAuthProvider({
  authority,
  clientId,
  redirectUri,
  onLoginComplete,
  children,
}: OidcAuthProviderProps) {
  const { userManager, oidcClient } = useMemo(() => {
    const settings = {
      authority,
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid profile email offline_access',
      requestTimeoutInSeconds: REQUEST_TIMEOUT_SECONDS,
    }
    return {
      // 取り直しは getAccessToken で必要になったときだけ行う
      userManager: new UserManager({ ...settings, automaticSilentRenew: false }),
      // UserManager.revokeTokens は取り消しの成功後に利用者を保存し直すので、ログアウトの仕上げでは保存しない取り消しに使う
      oidcClient: new OidcClient(settings),
    }
  }, [authority, clientId, redirectUri])
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const refreshing = useRef<Promise<OidcUser> | null>(null)
  // ログアウトを押したページは移動を待つだけになる。並んで動く処理がログインを始めたりトークンを使ったりしない
  const leaving = useRef(false)
  const started = useRef(false)
  const onLoginCompleteRef = useRef(onLoginComplete)
  onLoginCompleteRef.current = onLoginComplete

  const refresh = useCallback((): Promise<OidcUser> => {
    // 並んだ呼び出しが別々に更新用トークンを使うと、入れ替わる認可サーバーでは後の呼び出しが失敗する
    const run = async (): Promise<OidcUser> => {
      // 更新用トークンが無いと signinSilent は iframe での認証に切り替わるが、このプロバイダはその戻り先を持たない
      const current = await userManager.getUser()
      if (!current?.refresh_token) throw new LoginRequiredError('No refresh token')
      // 省略すると signinSilent は時間切れを undefined で上書きし、応答が止まると取り直しが終わらない
      const user = await userManager.signinSilent({
        silentRequestTimeoutInSeconds: REQUEST_TIMEOUT_SECONDS,
      })
      if (!user) throw new LoginRequiredError('No session after refresh')
      return user
    }
    refreshing.current ??= run().finally(() => {
      refreshing.current = null
    })
    return refreshing.current
  }, [userManager])

  /** 古いページが遅れて保存したものも含めてセッションを消し、その更新用トークンを取り消す（ほかの処理より先に行う） */
  const finishLogout = useCallback(async (): Promise<void> => {
    const user = await userManager.getUser()
    await userManager.removeUser()
    clearLogoutPending()
    if (!user?.refresh_token) return
    try {
      await Promise.race([
        oidcClient.revokeToken(user.refresh_token, 'refresh_token'),
        delay(REVOKE_TIMEOUT_MS),
      ])
    } catch {
      // 取り消せなくても、この端末のセッションはもう消してある
    }
  }, [userManager, oidcClient])

  useEffect(() => {
    // StrictMode の二重実行で、使い切りの認可コードを 2 回交換しない
    if (started.current) return
    started.current = true

    const signIn = async (): Promise<OidcUser | null> => {
      if (isLogoutPending()) {
        await finishLogout()
        return null
      }
      const params = new URLSearchParams(window.location.search)
      if (params.has('state') && (params.has('code') || params.has('error'))) {
        try {
          const user = await userManager.signinRedirectCallback()
          // ログインし直せたので、パスワードを求めるのはここまで（signinRedirect は移動を待って完了しないので、こちらで消す）
          clearPromptLogin()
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
      } catch (error: unknown) {
        // 通信の失敗ではセッションを消さない（エラーとして見せ、つながったら取り直せるようにする）
        if (!(classifyTokenFailure(error) instanceof LoginRequiredError)) throw error
        await userManager.removeUser()
        return null
      }
    }

    signIn().then(
      (user) => {
        if (!user) {
          setState({ status: 'unauthenticated' })
          return
        }
        setState({ status: 'authenticated', user: toAuthUser(user) })
        if (user.state !== undefined) {
          onLoginCompleteRef.current((user.state as SigninState).returnTo)
        }
      },
      (error: unknown) => {
        setState({ status: 'error', error: toAuthError(error) })
      }
    )
  }, [userManager, refresh, finishLogout])

  const getAccessToken = useCallback(async (): Promise<string> => {
    // ログインし直しを求めない（呼び出し側がログインを始めないよう、LoginRequiredError にしない）
    if (leaving.current) throw new AuthError('logged_out', 'Logged out')
    const stored = await userManager.getUser()
    if (stored && isUsable(stored)) return stored.access_token
    if (!stored?.refresh_token) throw new LoginRequiredError('No session')
    let user: OidcUser
    try {
      user = await refresh()
    } catch (error: unknown) {
      throw classifyTokenFailure(error)
    }
    // 取り直しを待つあいだにログアウトしたら、得たトークンを呼び出し側に渡さない（移動を待つページで API を送らせない）
    if (leaving.current) throw new AuthError('logged_out', 'Logged out')
    setState({ status: 'authenticated', user: toAuthUser(user) })
    return user.access_token
  }, [userManager, refresh])

  const login = useCallback(
    async (options?: LoginOptions): Promise<void> => {
      if (leaving.current) return
      const promptLogin = readPromptLogin()
      const state: SigninState = { returnTo: options?.returnTo }
      try {
        await userManager.signinRedirect(promptLogin ? { state, prompt: 'login' } : { state })
      } catch (error: unknown) {
        // 失敗を画面に出す。パスワードを求める印は消さない（ログインに成功して戻ったときに消す）
        setState({ status: 'error', error: toAuthError(error) })
      }
    },
    [userManager]
  )

  // このページでは消さず、移った先のページで仕上げる。このページで並んで動く取り直しなどが、消したあとに書き戻せないようにするため
  const logout = useCallback((): Promise<void> => {
    leaving.current = true
    markLogoutPending()
    markPromptLogin()
    window.location.assign(window.location.origin)
    return Promise.resolve()
  }, [])

  const value = useMemo<Auth>(
    () => ({ ...state, getAccessToken, login, logout }),
    [state, getAccessToken, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isUsable(user: OidcUser): boolean {
  return !user.expired && (user.expires_in ?? 0) > REFRESH_MARGIN_SECONDS
}

function toAuthUser(user: OidcUser): AuthUser {
  const { sub, name, email } = user.profile
  return { sub, name, email }
}

/** 認可サーバーが返したエラー（error / error_description）を AuthError にする */
function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error
  const message = error instanceof Error ? error.message : String(error)
  return new AuthError(oauthErrorCode(error) ?? 'unknown', message)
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

// sessionStorage が使えなければセッションもそもそも保存されないので、印も要らない
function isLogoutPending(): boolean {
  try {
    return window.sessionStorage.getItem(LOGOUT_PENDING_KEY) === '1'
  } catch {
    return false
  }
}

function markLogoutPending(): void {
  try {
    window.sessionStorage.setItem(LOGOUT_PENDING_KEY, '1')
  } catch {
    // 印を残せなければ、セッションも保存できていない
  }
}

function clearLogoutPending(): void {
  try {
    window.sessionStorage.removeItem(LOGOUT_PENDING_KEY)
  } catch {
    // 消せなくても、次のページで仕上げをもう一度するだけ
  }
}

function clearPromptLogin(): void {
  try {
    window.localStorage.removeItem(PROMPT_LOGIN_KEY)
  } catch {
    // 消せなくても次のログインでパスワードを求めるだけ
  }
}
