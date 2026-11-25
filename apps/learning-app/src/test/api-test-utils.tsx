import { type ReactNode, useMemo } from 'react'
import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import type { paths } from '@quri/contracts/types'
import { api } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'

const testAuthUser = { userName: 'Test User', onLogout: () => {} }

/** jsdom で URL を組み立てられる baseUrl を持ち、fetch を委譲して vi.spyOn(globalThis, 'fetch') を効かせる。 */
export const testClient = createClient<paths>({
  baseUrl: 'http://localhost',
  fetch: (input, init) => globalThis.fetch(input, init),
})

/** QueryClientProvider は含まないため、useQuery や useQueryClient を使うテストは自分で囲む。 */
export function TestApiProvider({ children }: { children: ReactNode }) {
  const $api = useMemo(() => createQueryClient(api), [])
  const apiContextValue = useMemo(() => ({ api: $api, client: testClient }), [$api])
  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={testAuthUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
