import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  OidcClient,
  UserManager,
  WebStorageStateStore,
  type User as OidcUser,
} from 'oidc-client-ts'
import {
  AuthContext,
  AuthError,
  LoginRequiredError,
  type Auth,
  type AuthState,
  type AuthUser,
  type LoginOptions,
} from './auth'
import { toAuthError } from './authErrors'

/** 期限まで残りがこれより短いアクセストークンは、使う前に取り直す（秒） */
const REFRESH_MARGIN_SECONDS = 60
/** 移った先のページが取り消しを待つ上限（ミリ秒）。そのあいだ画面は loading なので、通信の時間切れ（10 秒）より短く切り上げる */
const REVOKE_TIMEOUT_MS = 3000
/** discovery・トークン・取り消しの要求を打ち切る秒数。oidc-client-ts は既定では打ち切らない */
const REQUEST_TIMEOUT_SECONDS = 10
/** ログアウトした印。次のログインでパスワードを求める（全タブ共通） */
const PROMPT_LOGIN_KEY = 'quri.auth.prompt-login'
/** ログアウトの仕上げを、移った先のページに頼む印。ほかのタブはこの印の書き込みを storage イベントで受けてログアウトする */
const LOGOUT_PENDING_KEY = 'quri.auth.logout-pending'
/** セッションの保存キーの接頭辞。SDK が state に使う oidc. と分ける */
const SESSION_STORE_PREFIX = 'quri.auth.'
/** セッションを書き換える処理（取り直し・ログアウトの仕上げ）を、タブをまたいで 1 つずつ行うためのロック名 */
const SESSION_LOCK_NAME = 'quri.auth.session'

/** login で SDK がブラウザ（localStorage）に保存し、ログインから戻ったときに受け取る値。認可サーバーへは state の ID だけを送る */
type SigninState = { returnTo?: string }

/** 起動時に決まるセッション。ログインから戻ったところかどうかを、種類で明示する */
type InitialSession =
  | { kind: 'callback'; user: OidcUser; returnTo: string | undefined }
  | { kind: 'restored'; user: OidcUser }
  | { kind: 'signedOut' }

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

/** 汎用 OIDC の認可コードフロー（PKCE）でログインし、useAuth() に状態を渡す。セッションは全タブで共有する（README を参照） */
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
      // 取り直しは getAccessToken で必要になったときだけ行う。保存先を全タブ共通にする
      userManager: new UserManager({
        ...settings,
        automaticSilentRenew: false,
        // SDK はログインからの戻りで、URL の state をキー（既定の接頭辞 oidc.）にして localStorage の値を消す。同じ接頭辞だと、細工した state でセッションを消せてしまう
        userStore: new WebStorageStateStore({
          store: window.localStorage,
          prefix: SESSION_STORE_PREFIX,
        }),
      }),
      // UserManager.revokeTokens は取り消しの成功後に利用者を保存し直すので、ログアウトの仕上げでは保存しない取り消しに使う
      oidcClient: new OidcClient(settings),
    }
  }, [authority, clientId, redirectUri])
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  // このタブが画面に出している利用者。共有のセッションが別の利用者に入れ替わっていたら、次のトークン取得でこのタブを離れる
  const shownSub = useRef<string | null>(null)
  const refreshing = useRef<Promise<OidcUser> | null>(null)
  // ログアウトしたページは移動を待つだけになる。並んで動く処理がログインを始めたりトークンを使ったりしない
  const leaving = useRef(false)
  const started = useRef(false)
  const onLoginCompleteRef = useRef(onLoginComplete)
  onLoginCompleteRef.current = onLoginComplete

  const refresh = useCallback((): Promise<OidcUser> => {
    // 更新用トークンを入れ替える認可サーバーでは、同じ更新用トークンを 2 回使うと後のほうが失敗する。タブの中でも外でも 1 つずつ使う
    const run = () =>
      withSessionLock(async (): Promise<OidcUser> => {
        if (isLogoutPending()) throw loggedOut()
        const current = await userManager.getUser()
        // ほかのタブがロックを持つあいだに取り直していれば、それを使う
        if (current && isUsable(current)) return current
        // 更新用トークンが無いと signinSilent は iframe での認証に切り替わるが、このプロバイダはその戻り先を持たない
        if (!current?.refresh_token)
          throw new LoginRequiredError('login_required', 'No refresh token')
        // 省略すると signinSilent は時間切れを undefined で上書きし、応答が止まると取り直しが終わらない
        const user = await userManager.signinSilent({
          silentRequestTimeoutInSeconds: REQUEST_TIMEOUT_SECONDS,
        })
        if (!user) throw new LoginRequiredError('login_required', 'No session after refresh')
        return user
      })
    refreshing.current ??= run().finally(() => {
      refreshing.current = null
    })
    return refreshing.current
  }, [userManager])

  /** 古いページが遅れて保存したものも含めてセッションを消し、その更新用トークンを取り消す（ほかの処理より先に行う） */
  const finishLogout = useCallback(async (): Promise<void> => {
    // 取り直しの途中なら、その保存が終わるのを待ってから消す
    const refreshToken = await withSessionLock(async () => {
      const user = await userManager.getUser()
      await userManager.removeUser()
      clearLogoutPending()
      return user?.refresh_token
    })
    if (!refreshToken) return
    // 取り消せなくても、この端末のセッションはもう消してある。サーバー側で有効なまま残るので、気づけるように警告だけ残す（トークンの値は出さない）
    try {
      const result = await Promise.race([
        oidcClient.revokeToken(refreshToken, 'refresh_token').then(() => 'revoked' as const),
        delay(REVOKE_TIMEOUT_MS).then(() => 'timeout' as const),
      ])
      if (result === 'timeout') console.warn('[auth] Refresh token revocation timed out')
    } catch (error: unknown) {
      console.warn('[auth] Failed to revoke refresh token', toAuthError(error))
    }
  }, [userManager, oidcClient])

  /** このページを離れてトップへ移る。前の利用者の画面を残さないよう、移動を待つあいだは loading にする */
  const leave = useCallback(() => {
    leaving.current = true
    setState({ status: 'loading' })
    window.location.assign(window.location.origin)
  }, [])

  const showUser = useCallback((user: OidcUser) => {
    shownSub.current = user.profile.sub
    setState({ status: 'authenticated', user: toAuthUser(user) })
  }, [])

  useEffect(() => {
    // StrictMode の二重実行で、使い切りの認可コードを 2 回交換しない。props が変わってもやり直さない（最初の値だけを使う）
    if (started.current) return
    started.current = true

    const resolveInitialSession = async (): Promise<InitialSession> => {
      if (isLogoutPending()) {
        await finishLogout()
        return { kind: 'signedOut' }
      }
      if (isSigninCallback()) {
        try {
          // SDK はここで共有のセッションを保存する。ほかのタブで応答を待つ取り直しが、あとから前の利用者のセッションで上書きしないよう、同じロックの中で行う
          const user = await withSessionLock(async () => {
            const signedIn = await userManager.signinRedirectCallback()
            // ログインし直せたので、パスワードを求めるのはここまで（signinRedirect は移動を待って完了しないので、こちらで消す）。ただし交換のあいだにほかのタブでログアウトしていたら、そのログアウトの印は残す
            if (!isLogoutPending()) clearPromptLogin()
            return signedIn
          })
          // 交換のあいだにほかのタブでログアウトしていたら、いま保存したセッションもそのログアウトで消す
          if (isLogoutPending()) {
            await finishLogout()
            return { kind: 'signedOut' }
          }
          const returnTo = (user.state as SigninState | undefined)?.returnTo
          return { kind: 'callback', user, returnTo }
        } finally {
          // 成功しても失敗しても、使い終えた code / state を URL に残さない
          window.history.replaceState(window.history.state, '', window.location.pathname)
        }
      }
      const stored = await userManager.getUser()
      if (!stored) return { kind: 'signedOut' }
      if (isUsable(stored)) return { kind: 'restored', user: stored }
      try {
        return { kind: 'restored', user: await refresh() }
      } catch (error: unknown) {
        const authError = toAuthError(error)
        // 通信の失敗ではセッションを消さない（network_error として見せ、再読み込みで取り直せるようにする）
        if (!(authError instanceof LoginRequiredError)) throw authError
        await userManager.removeUser()
        return { kind: 'signedOut' }
      }
    }

    resolveInitialSession().then(
      (session) => {
        if (leaving.current) return
        if (session.kind === 'signedOut') {
          setState({ status: 'unauthenticated' })
          return
        }
        showUser(session.user)
        if (session.kind === 'callback') onLoginCompleteRef.current(session.returnTo)
      },
      (error: unknown) => {
        if (leaving.current) return
        setState({ status: 'error', error: toAuthError(error) })
      }
    )
  }, [userManager, refresh, finishLogout, showUser])

  useEffect(() => {
    // ほかのタブでログアウトしたら、このタブも離れる（仕上げは移った先のページのどれか 1 つが行う）
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOGOUT_PENDING_KEY && event.newValue === '1') leave()
    }
    // 「戻る」でメモリから復元されたページは、ほかのタブでの変化を受け取れていないので、前の画面を出さずに読み込み直す
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [leave])

  const getAccessToken = useCallback(async (): Promise<string> => {
    // ログアウトしたページでは、取り出しも取り直しも始めない
    if (leaving.current) throw loggedOut()
    const outcome = await currentUser(userManager, refresh).then(
      (value) => ({ ok: true as const, ...value }),
      (error: unknown) => ({ ok: false as const, error })
    )
    // 待つあいだにログアウトしたら、成功・失敗のどちらでも logged_out にする（トークンを渡さず、呼び出し側がログインを始めないよう LoginRequiredError にもしない）
    if (leaving.current) throw loggedOut()
    if (!outcome.ok) throw toAuthError(outcome.error)
    // 共有のセッションが別の利用者に入れ替わっていたら、その利用者のトークンをこのタブの画面から使わせない
    if (shownSub.current !== null && outcome.user.profile.sub !== shownSub.current) {
      leave()
      throw loggedOut()
    }
    if (outcome.refreshed) showUser(outcome.user)
    return outcome.user.access_token
  }, [userManager, refresh, leave, showUser])

  const login = useCallback(
    (options?: LoginOptions): void => {
      if (leaving.current) return
      const promptLogin = readPromptLogin()
      const state: SigninState = { returnTo: options?.returnTo }
      // 成功するとページが移るので、この Promise は完了しない。失敗だけを画面に出す（パスワードを求める印は、ログインに成功して戻ったときに消す）
      userManager
        .signinRedirect(promptLogin ? { state, prompt: 'login' } : { state })
        .catch((error: unknown) => setState({ status: 'error', error: toAuthError(error) }))
    },
    [userManager]
  )

  // このページでは消さず、移った先のページで仕上げる。このページで並んで動く取り直しなどが、消したあとに書き戻せないようにするため
  const logout = useCallback((): void => {
    markLogoutPending()
    markPromptLogin()
    leave()
  }, [leave])

  const value = useMemo<Auth>(
    () => ({ ...state, getAccessToken, login, logout }),
    [state, getAccessToken, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Web Locks API があればタブをまたいで 1 つずつ実行する。無いブラウザでは、このタブの中だけでそろえる */
function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task()
  return navigator.locks.request(SESSION_LOCK_NAME, task) as Promise<T>
}

function isSigninCallback(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.has('state') && (params.has('code') || params.has('error'))
}

/** 保存済みのセッションを、期限まで余裕があればそのまま、なければ取り直して返す */
async function currentUser(
  userManager: UserManager,
  refresh: () => Promise<OidcUser>
): Promise<{ user: OidcUser; refreshed: boolean }> {
  const stored = await userManager.getUser()
  if (stored && isUsable(stored)) return { user: stored, refreshed: false }
  return { user: await refresh(), refreshed: true }
}

function loggedOut(): AuthError {
  return new AuthError('logged_out', 'Logged out')
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 期限まで余裕があるか。認可サーバーが期限（expires_in）を返さなければ、使えるものとして扱い、API に断られるまで使う */
function isUsable(user: OidcUser): boolean {
  return user.expires_in === undefined || user.expires_in > REFRESH_MARGIN_SECONDS
}

function toAuthUser(user: OidcUser): AuthUser {
  const { sub, name, email } = user.profile
  return { sub, name, email }
}

// localStorage が使えない環境（プライベートブラウズ等）では、セッションも印も残らない。印が無ければ通常のログイン・ログアウトになる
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

function isLogoutPending(): boolean {
  try {
    return window.localStorage.getItem(LOGOUT_PENDING_KEY) === '1'
  } catch {
    return false
  }
}

function markLogoutPending(): void {
  try {
    window.localStorage.setItem(LOGOUT_PENDING_KEY, '1')
  } catch {
    // 印を残せなければ、セッションも保存できていない
  }
}

function clearLogoutPending(): void {
  try {
    window.localStorage.removeItem(LOGOUT_PENDING_KEY)
  } catch {
    // 消せなくても、次のページで仕上げをもう一度するだけ
  }
}
