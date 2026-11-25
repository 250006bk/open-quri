import { LoginRequiredError } from './auth'

/** 認可サーバーが「ログインし直しが必要」と返すエラーコード（OAuth 2.0 / OpenID Connect） */
const LOGIN_REQUIRED_CODES = new Set([
  'login_required',
  'consent_required',
  'interaction_required',
  'invalid_grant',
])

/** SDK の失敗のうちログインし直しが必要なものだけを LoginRequiredError にし、通信の失敗などは元のまま返す */
export function classifyTokenFailure(error: unknown): unknown {
  const code = oauthErrorCode(error)
  if (code === undefined || !LOGIN_REQUIRED_CODES.has(code)) return error
  return new LoginRequiredError(error instanceof Error ? error.message : code, code)
}

/** SDK のエラーが持つ OAuth のエラーコード（error プロパティ） */
export function oauthErrorCode(error: unknown): string | undefined {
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
