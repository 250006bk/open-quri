import { createContext, useContext } from 'react'

/** ログインした利用者のうち、アプリが読む項目 */
export type AuthUser = {
  sub: string
  name?: string
  email?: string
}

/** ログインの状態。読み込み中・未ログイン・ログイン済み・失敗のどれか 1 つだけをとる */
export type AuthState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'error'; error: AuthError }

export type LoginOptions = {
  /** ログインから戻ったあとに onLoginComplete へ渡す、アプリ内の戻り先 */
  returnTo?: string
}

export type AuthActions = {
  /** API に付けるアクセストークン。失敗はいつも AuthError（ログインし直しが必要なら LoginRequiredError） */
  getAccessToken: () => Promise<string>
  /** 認可サーバーのログイン画面へ移る。移動で終わるので待てない。始められなければ status が error になる */
  login: (options?: LoginOptions) => void
  /** ログアウトしてサイトのトップへ戻る。移動で終わるので待てない */
  logout: () => void
}

export type Auth = AuthState & AuthActions

/** このライブラリが決めるコード。ほかは認可サーバーが返した OAuth / OIDC のエラーコード（例: access_denied） */
export type LibraryAuthErrorCode = 'login_required' | 'logged_out' | 'network_error' | 'unknown'

/** ログインやトークン取得の失敗。code の意味は LibraryAuthErrorCode と README を参照 */
export class AuthError extends Error {
  readonly code: LibraryAuthErrorCode | (string & {})

  constructor(code: LibraryAuthErrorCode | (string & {}), message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

/** セッションが無い・切れたため、ログインし直す必要がある（code は login_required か認可サーバーのコード） */
export class LoginRequiredError extends AuthError {
  constructor(code: 'login_required' | (string & {}), message: string) {
    super(code, message)
    this.name = 'LoginRequiredError'
  }
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (auth === null) {
    throw new Error(
      'useAuth must be used within an AuthProvider (Auth0AuthProvider / OidcAuthProvider)'
    )
  }
  return auth
}
