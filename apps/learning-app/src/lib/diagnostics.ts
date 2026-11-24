import { isApiError } from '@/lib/api'

/** スクリーンショットだけで失敗段階 (API の応答 / Auth0 / ネットワークや例外) を見分けられる短いコードにする。 */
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
