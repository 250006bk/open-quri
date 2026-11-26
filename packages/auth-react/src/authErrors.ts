import { AuthError, LoginRequiredError } from './auth'

/** 認可サーバーが「ログインし直しが必要」と返すエラーコード（OAuth 2.0 / OpenID Connect） */
const LOGIN_REQUIRED_CODES = new Set([
  'login_required',
  'consent_required',
  'interaction_required',
  'invalid_grant',
])

/** 通信の失敗・時間切れとみなすエラー名（fetch の失敗は TypeError、oidc-client-ts の時間切れは ErrorTimeout） */
const NETWORK_ERROR_NAMES = new Set(['TypeError', 'ErrorTimeout', 'AbortError', 'TimeoutError'])

/** SDK などの失敗を AuthError にそろえる。SDK のエラーは送った本文（更新用トークン）を持ちうるので、メッセージだけを写す */
export function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error
  const message = error instanceof Error ? error.message : String(error)
  const code = oauthErrorCode(error)
  if (code !== undefined) {
    return LOGIN_REQUIRED_CODES.has(code)
      ? new LoginRequiredError(code, message)
      : new AuthError(code, message)
  }
  const isNetworkFailure = error instanceof Error && NETWORK_ERROR_NAMES.has(error.name)
  return new AuthError(isNetworkFailure ? 'network_error' : 'unknown', message)
}

/** SDK のエラーが持つ OAuth のエラーコード（error プロパティ） */
function oauthErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof error.error === 'string'
  ) {
    return error.error
  }
  return undefined
}
