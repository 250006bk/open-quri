import { type ReactNode, useMemo } from 'react'
import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import type { paths } from '@quri/contracts/types'
import { api } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'

const testAuthUser = { userName: 'Test User', onLogout: () => {} }

/** テスト用: 有効な baseUrl を持つクライアント（Node.js/jsdom でURL構築が成功する）
 * fetch をデリゲートすることで、vi.spyOn(globalThis, 'fetch') によるモックが効く */
export const testClient = createClient<paths>({
  baseUrl: 'http://localhost',
  fetch: (input, init) => globalThis.fetch(input, init),
})

/**
 * テスト用の ApiProvider + AuthUserProvider ラッパー
 *
 * vi.mock('@/lib/api') でモックされた api を openapi-react-query でラップして提供する。
 * AuthUserProvider もテスト用デフォルト値で提供するため、
 * useAuthUser を呼ぶコンポーネントも Provider 不足でクラッシュしない。
 * 各テストの render ラッパーに含めて使う。
 *
 * 注意: QueryClientProvider は含まない。$api.useQuery() や useQueryClient() を使う
 * テストでは、テスト側で QueryClientProvider で囲むこと。
 */
export function TestApiProvider({ children }: { children: ReactNode }) {
  const $api = useMemo(() => createQueryClient(api), [])
  const apiContextValue = useMemo(() => ({ api: $api, client: testClient }), [$api])
  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={testAuthUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
