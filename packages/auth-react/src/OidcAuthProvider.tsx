import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { OidcClient, User as OidcUser, UserManager, type RefreshState } from 'oidc-client-ts'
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
/** ログアウトした印。次のログインでパスワードを求める */
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'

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
    }
    return {
      // 取り直しは getAccessToken で必要になったときだけ行う
      userManager: new UserManager({ ...settings, automaticSilentRenew: false }),
      // UserManager の取り直し・取り消しは成功後に利用者を自動で保存する。保存を自分で決めるため、通信だけを OidcClient で行う
      oidcClient: new OidcClient(settings),
    }
  }, [authority, clientId, redirectUri])
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const refreshing = useRef<Promise<OidcUser> | null>(null)
  const storing = useRef<Promise<void> | null>(null)
  const loggedOut = useRef(false)
  const started = useRef(false)
  const onLoginCompleteRef = useRef(onLoginComplete)
  onLoginCompleteRef.current = onLoginComplete

  const refresh = useCallback((): Promise<OidcUser> => {
    const run = async (): Promise<OidcUser> => {
      const current = await userManager.getUser()
      const refreshToken = current?.refresh_token
      if (!current || !refreshToken) throw new LoginRequiredError('No session')
      // RefreshState は型だけが公開されていて、実行時には export されていない
      const refreshState: RefreshState = {
        refresh_token: refreshToken,
        id_token: current.id_token,
        session_state: current.session_state,
        scope: current.scope,
        profile: current.profile,
      }
      const response = await oidcClient.useRefreshToken({ state: refreshState })
      const user = new OidcUser({ ...refreshState, ...response })
      if (loggedOut.current) {
        // ログアウトのあとに届いた取り直しは保存しない。発行された新しい更新用トークンも使わせない
        if (user.refresh_token) {
          oidcClient.revokeToken(user.refresh_token, 'refresh_token').catch(() => undefined)
        }
        throw new LoginRequiredError('Logged out during refresh')
      }
      storing.current = userManager.storeUser(user)
      await storing.current
      return user
    }
    // 並んだ呼び出しが別々に更新用トークンを使うと、入れ替わる認可サーバーでは後の呼び出しが失敗する
    refreshing.current ??= run().finally(() => {
      refreshing.current = null
    })
    return refreshing.current
  }, [userManager, oidcClient])

  useEffect(() => {
    // StrictMode の二重実行で、使い切りの認可コードを 2 回交換しない
    if (started.current) return
    started.current = true

    const signIn = async (): Promise<OidcUser | null> => {
      const params = new URLSearchParams(window.location.search)
      if (params.has('state') && (params.has('code') || params.has('error'))) {
        try {
          return await userManager.signinRedirectCallback()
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
  }, [userManager, refresh])

  const getAccessToken = useCallback(async (): Promise<string> => {
    if (loggedOut.current) throw new LoginRequiredError('Logged out')
    const stored = await userManager.getUser()
    if (stored && isUsable(stored)) return stored.access_token
    if (!stored?.refresh_token) throw new LoginRequiredError('No session')
    try {
      const user = await refresh()
      setState({ status: 'authenticated', user: toAuthUser(user) })
      return user.access_token
    } catch (error: unknown) {
      throw classifyTokenFailure(error)
    }
  }, [userManager, refresh])

  const login = useCallback(
    async (options?: LoginOptions): Promise<void> => {
      const promptLogin = readPromptLogin()
      clearPromptLogin()
      const state: SigninState = { returnTo: options?.returnTo }
      await userManager.signinRedirect(promptLogin ? { state, prompt: 'login' } : { state })
    },
    [userManager]
  )

  const logout = useCallback(async (): Promise<void> => {
    // 以後の取り直しの結果は保存しない。始まっていた保存は待ってから消す（取り直しの保存は refresh だけが行う）
    loggedOut.current = true
    await storing.current?.catch(() => undefined)
    // 先に端末のセッションを消す。取り消しが遅れて成功しても、セッションを書き戻す処理は無い
    const user = await userManager.getUser()
    await userManager.removeUser()
    markPromptLogin()
    if (user?.refresh_token) {
      try {
        await Promise.race([
          oidcClient.revokeToken(user.refresh_token, 'refresh_token'),
          delay(REVOKE_TIMEOUT_MS),
        ])
      } catch {
        // 取り消せなくても、この端末からはログアウトさせる（更新用トークンはもう消してある）
      }
    }
    window.location.assign(window.location.origin)
  }, [userManager, oidcClient])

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

function clearPromptLogin(): void {
  try {
    window.localStorage.removeItem(PROMPT_LOGIN_KEY)
  } catch {
    // 消せなくても次のログインでパスワードを求めるだけ
  }
}
