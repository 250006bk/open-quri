import { AuthError } from '@quri/auth-react'
import { isApiError } from '@/lib/api'

/** スクリーンショットだけで失敗段階 (API の応答 / ログイン / ネットワークや例外) を見分けられる短いコードにする。 */
export function formatErrorDiagnostic(error: unknown): string {
  if (isApiError(error)) {
    return `api ${error.status}: ${error.detail}`
  }
  if (error instanceof AuthError) {
    return `auth ${error.code}: ${error.message}`
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  return String(error)
}
