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
  /** API に付けるアクセストークン。ログインし直す必要があれば LoginRequiredError で失敗する */
  getAccessToken: () => Promise<string>
  /** 認可サーバーのログイン画面へ移る */
  login: (options?: LoginOptions) => Promise<void>
  /** ログアウトしてサイトのトップへ戻る */
  logout: () => Promise<void>
}

export type Auth = AuthState & AuthActions

/** ログインの失敗。code は認可サーバーが返したエラーコード（例: access_denied） */
export class AuthError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

/** セッションが無い・切れたため、ログインし直す必要がある */
export class LoginRequiredError extends AuthError {
  constructor(message: string, code = 'login_required') {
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
