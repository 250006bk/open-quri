import { isApiError } from '@/lib/api'

/**
 * エラー内容を切り分け用の短い診断コードに整形する。
 *
 * 受講生は開発者ツールを開けないことが多いため、エラー画面に表示してスクリーン
 * ショットだけで失敗段階を判別できるようにする。
 *
 * - `api <status>: <detail>`: API に到達し HTTP エラー応答が返った
 * - `auth <code>: <description>`: Auth0 のトークン取得・認証コールバックに失敗 (login_required 等)
 * - `<Error名>: <message>`: ネットワーク/CORS や render 中の例外 (例 `TypeError: Failed to fetch`)
 */
export function formatErrorDiagnostic(error: unknown): string {
  if (isApiError(error)) {
    return `api ${error.status}: ${error.detail}`
  }
  if (error instanceof Object && 'error' in error) {
    const code = String((error as { error: unknown }).error)
    const description =
      'error_description' in error
        ? String((error as { error_description: unknown }).error_description)
        : ''
    return description ? `auth ${code}: ${description}` : `auth ${code}`
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  return String(error)
}
