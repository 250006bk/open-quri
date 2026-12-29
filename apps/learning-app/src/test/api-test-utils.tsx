import { type ReactNode, useMemo } from 'react'
import createQueryClient from 'openapi-react-query'
import { api } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { testClient } from './api-test-client'

const testAuthUser = { userName: 'Test User', onLogout: () => {} }

/** QueryClientProvider は含まないため、useQuery や useQueryClient を使うテストは自分で囲む。 */
export function TestApiProvider({
  children,
  useTestClientForQueries = false,
}: Readonly<{
  children: ReactNode
  /** MSW で一覧取得も差し替えるテストでは、保存と同じクライアントを使う。 */
  useTestClientForQueries?: boolean
}>) {
  const queryApi = useTestClientForQueries ? testClient : api
  const $api = useMemo(() => createQueryClient(queryApi), [queryApi])
  const apiContextValue = useMemo(() => ({ api: $api, client: testClient }), [$api])
  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={testAuthUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
