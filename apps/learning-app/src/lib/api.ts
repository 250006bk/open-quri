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

/**
 * 教材（またはその言語版）が存在しない・削除済み・アクセス範囲外であることを示すエラーか。
 *
 * 契約（MaterialDocumentErrorResponse）の `error_code` で判定する。別の言語版へ置き換えず
 * 「利用できません」と案内する対象で、再試行しても結果は変わらない。
 */
export function isMaterialUnavailableError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('error_code' in error)) return false
  const { error_code: errorCode } = error as { error_code: unknown }
  return errorCode === 'document_not_found' || errorCode === 'material_not_found'
}

/**
 * エラーレスポンスのボディに HTTP ステータスコードを注入するミドルウェア
 *
 * openapi-react-query はエラー時にレスポンスボディのみを throw するため、
 * ステータスコードが失われる。このミドルウェアでボディに status を付与し、
 * コンポーネント側でステータスコードによる分岐を可能にする。
 *
 * 注意: ボディに既存の status フィールドがあっても HTTP ステータスコードで上書きする。
 */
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

/**
 * トークン注入 + 401 ハンドリングを行うカスタム fetch を返す
 *
 * API が 401 を返した場合はリダイレクトせずエラーをログに出力する。
 * トークン取得は成功しているのに API が 401 を返すケース（audience 不一致等）で
 * 無限リダイレクトループを防ぐため。
 */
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

/**
 * 認証付き openapi-fetch クライアントを生成する
 *
 * Auth0 の getAccessTokenSilently を fetch に組み込み、
 * トークン注入と 401/login_required ハンドリングを提供する。
 */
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
