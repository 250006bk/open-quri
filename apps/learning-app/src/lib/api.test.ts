import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { isApiError, isMaterialUnavailableError, errorStatusMiddleware } from './api'

/**
 * createAuthenticatedClient が返す fetch client のテスト
 *
 * openapi-fetch の内部実装に依存せず、createAuthenticatedClient が生成する
 * カスタム fetch の振る舞いを検証する。createAuthenticatedClient は内部で
 * createAuthFetch を呼んでいるため、ここでは統合的にテストする。
 */

// openapi-fetch をモックして、渡された fetch オプションを取り出す
let capturedFetch: typeof fetch
vi.mock('openapi-fetch', () => ({
  default: (opts: { fetch?: typeof fetch }) => {
    if (opts.fetch) capturedFetch = opts.fetch
    return { use: () => {} } // openapi-fetch client のモック（use は errorStatusMiddleware 登録に必要）
  },
}))

// テスト対象を動的に import（vi.mock の後に）
const { createAuthenticatedClient } = await import('./api')

describe('createAuthenticatedClient', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  function setupClient(getToken: () => Promise<string>, onLoginRequired: () => void) {
    createAuthenticatedClient(getToken, onLoginRequired)
    return capturedFetch
  }

  describe('トークン注入', () => {
    it('Authorization ヘッダーに Bearer トークンを付与する', async () => {
      const getToken = vi.fn().mockResolvedValue('test-token')
      const authFetch = setupClient(getToken, vi.fn())

      vi.mocked(globalThis.fetch).mockResolvedValue(new Response(null, { status: 200 }))

      await authFetch(new Request('https://api.example.com/test'))

      const calledRequest = vi.mocked(globalThis.fetch).mock.calls[0][0] as Request
      expect(calledRequest.headers.get('Authorization')).toBe('Bearer test-token')
    })

    it('既存の headers を壊さない', async () => {
      const getToken = vi.fn().mockResolvedValue('test-token')
      const authFetch = setupClient(getToken, vi.fn())

      vi.mocked(globalThis.fetch).mockResolvedValue(new Response(null, { status: 200 }))

      const request = new Request('https://api.example.com/test', {
        headers: { 'X-Custom': 'value' },
      })
      await authFetch(request)

      const calledRequest = vi.mocked(globalThis.fetch).mock.calls[0][0] as Request
      expect(calledRequest.headers.get('Authorization')).toBe('Bearer test-token')
      expect(calledRequest.headers.get('X-Custom')).toBe('value')
    })
  })

  describe('トークン取得エラー', () => {
    it('login_required エラー時に onLoginRequired を呼び出す', async () => {
      const error = { error: 'login_required' }
      const onLoginRequired = vi.fn()
      const authFetch = setupClient(vi.fn().mockRejectedValue(error), onLoginRequired)

      await expect(authFetch(new Request('https://api.example.com/test'))).rejects.toBe(error)
      expect(onLoginRequired).toHaveBeenCalled()
    })

    it('consent_required エラー時に onLoginRequired を呼び出す', async () => {
      const error = { error: 'consent_required' }
      const onLoginRequired = vi.fn()
      const authFetch = setupClient(vi.fn().mockRejectedValue(error), onLoginRequired)

      await expect(authFetch(new Request('https://api.example.com/test'))).rejects.toBe(error)
      expect(onLoginRequired).toHaveBeenCalled()
    })

    it('その他のエラー時は onLoginRequired を呼ばずに例外を投げる', async () => {
      const error = new Error('network error')
      const onLoginRequired = vi.fn()
      const authFetch = setupClient(vi.fn().mockRejectedValue(error), onLoginRequired)

      await expect(authFetch(new Request('https://api.example.com/test'))).rejects.toBe(error)
      expect(onLoginRequired).not.toHaveBeenCalled()
    })
  })

  describe('レスポンスハンドリング', () => {
    it('401 レスポンス時はリダイレクトせず console.error を出力する', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      const onLoginRequired = vi.fn()
      const authFetch = setupClient(vi.fn().mockResolvedValue('token'), onLoginRequired)

      vi.mocked(globalThis.fetch).mockResolvedValue(new Response(null, { status: 401 }))

      await authFetch(new Request('https://api.example.com/test'))

      expect(onLoginRequired).not.toHaveBeenCalled()
      expect(consoleError).toHaveBeenCalledWith(
        'API auth error: token was obtained but API returned 401.',
        'Check API auth configuration (AUTH0_DOMAIN, AUTH0_AUDIENCE, etc.).',
        expect.any(String)
      )
      consoleError.mockRestore()
    })

    it('200 レスポンス時は onLoginRequired を呼ばない', async () => {
      const onLoginRequired = vi.fn()
      const authFetch = setupClient(vi.fn().mockResolvedValue('token'), onLoginRequired)

      vi.mocked(globalThis.fetch).mockResolvedValue(new Response(null, { status: 200 }))

      await authFetch(new Request('https://api.example.com/test'))

      expect(onLoginRequired).not.toHaveBeenCalled()
    })
  })
})

describe('errorStatusMiddleware', () => {
  const callOnResponse = (response: Response) =>
    errorStatusMiddleware.onResponse!({
      response,
      request: new Request('https://api.example.com'),
      options: {},
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)

  it('エラーレスポンスのボディに HTTP ステータスコードを注入する', async () => {
    const response = new Response(JSON.stringify({ detail: 'Not found' }), {
      status: 404,
      statusText: 'Not Found',
    })

    const result = await callOnResponse(response)

    expect(result).toBeInstanceOf(Response)
    const body = await result!.json()
    expect(body).toEqual({ detail: 'Not found', status: 404 })
    expect(result!.status).toBe(404)
  })

  it('422 レスポンスのボディにステータスコードを注入する', async () => {
    const response = new Response(
      JSON.stringify({ detail: 'At least 10 published questions are required' }),
      { status: 422 }
    )

    const result = await callOnResponse(response)

    const body = await result!.json()
    expect(body).toEqual({
      detail: 'At least 10 published questions are required',
      status: 422,
    })
    expect(isApiError(body)).toBe(true)
  })

  it('成功レスポンスは変更しない', async () => {
    const response = new Response(JSON.stringify({ data: 'ok' }), { status: 200 })

    const result = await callOnResponse(response)

    expect(result).toBeUndefined()
  })

  it('JSON でないエラーレスポンスは変更しない', async () => {
    const response = new Response('Internal Server Error', { status: 500 })

    const result = await callOnResponse(response)

    expect(result).toBeUndefined()
  })
})

describe('isApiError', () => {
  it('status と detail を持つオブジェクトに true を返す', () => {
    expect(isApiError({ detail: 'Not found', status: 404 })).toBe(true)
  })

  it('status がないオブジェクトに false を返す', () => {
    expect(isApiError({ detail: 'Not found' })).toBe(false)
  })

  it('detail がないオブジェクトに false を返す', () => {
    expect(isApiError({ status: 404 })).toBe(false)
  })

  it('null に false を返す', () => {
    expect(isApiError(null)).toBe(false)
  })

  it('undefined に false を返す', () => {
    expect(isApiError(undefined)).toBe(false)
  })

  it('status が文字列のオブジェクトに false を返す', () => {
    expect(isApiError({ detail: 'error', status: '404' })).toBe(false)
  })
})

describe('isMaterialUnavailableError', () => {
  it.each(['document_not_found', 'material_not_found'])(
    '言語版・教材が利用できないエラーコード %s に true を返す',
    (errorCode) => {
      expect(
        isMaterialUnavailableError({ detail: '利用できません', status: 404, error_code: errorCode })
      ).toBe(true)
    }
  )

  it('その他のエラーコードや通信エラーには false を返す', () => {
    expect(
      isMaterialUnavailableError({
        detail: 'x',
        status: 422,
        error_code: 'reference_document_required',
      })
    ).toBe(false)
    expect(isMaterialUnavailableError({ detail: 'x', status: 500 })).toBe(false)
    expect(isMaterialUnavailableError(new TypeError('Failed to fetch'))).toBe(false)
  })
})
