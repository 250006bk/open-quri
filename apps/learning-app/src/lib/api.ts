import createClient from 'openapi-fetch'
import type { Middleware } from 'openapi-fetch'
import type { paths } from '@quri/contracts/types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

/** errorStatusMiddleware が注入するエラーレスポンスの型 */
export interface ApiErrorBody {
  detail: string
  status: number
}

/** error が ApiErrorBody かどうかを判定する型ガード */
export function isApiError(error: unknown): error is ApiErrorBody {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as Record<string, unknown>).status === 'number' &&
    'detail' in error &&
    typeof (error as Record<string, unknown>).detail === 'string'
  )
}

/** 削除済み・アクセス範囲外も含む。再試行しても変わらないため、別のドキュメントに置き換えず「利用できません」と案内する。 */
export function isDocumentNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('error_code' in error)) return false
  return (error as { error_code: unknown }).error_code === 'document_not_found'
}

/** openapi-react-query はボディだけを throw するため、既存の status を上書きしてでも HTTP ステータスをボディに入れる。 */
export const errorStatusMiddleware: Middleware = {
  async onResponse({ response }) {
    if (response.ok) return undefined
    const cloned = response.clone()
    try {
      const body = await cloned.json()
      return new Response(JSON.stringify({ ...body, status: response.status }), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    } catch {
      return undefined
    }
  },
}

/** 素の openapi-fetch クライアント（認証なし・MSW モード用） */
export const api = createClient<paths>({ baseUrl: API_BASE_URL })
api.use(errorStatusMiddleware)

/** トークンを取れても audience 不一致などで 401 になりうるため、401 ではリダイレクトせずログだけ出して無限ループを防ぐ。 */
function createAuthFetch(
  getToken: () => Promise<string>,
  onLoginRequired: () => void
): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)

    try {
      const token = await getToken()
      request.headers.set('Authorization', `Bearer ${token}`)
    } catch (error: unknown) {
      if (
        error instanceof Object &&
        'error' in error &&
        (error.error === 'login_required' || error.error === 'consent_required')
      ) {
        onLoginRequired()
      }
      throw error
    }

    const response = await fetch(request)

    if (response.status === 401) {
      console.error(
        'API auth error: token was obtained but API returned 401.',
        'Check API auth configuration (AUTH0_DOMAIN, AUTH0_AUDIENCE, etc.).',
        request.url
      )
    }

    return response
  }
}

export function createAuthenticatedClient(
  getToken: () => Promise<string>,
  onLoginRequired: () => void
) {
  const client = createClient<paths>({
    baseUrl: API_BASE_URL,
    fetch: createAuthFetch(getToken, onLoginRequired),
  })
  client.use(errorStatusMiddleware)
  return client
}
