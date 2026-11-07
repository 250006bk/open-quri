import { useMemo, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

import { LocaleProvider } from '@/app/LocaleProvider'
import { TestApiProvider } from '@/test/api-test-utils'

/** locale 関連テストの共通 provider stack。必要な画面だけで route を指定する。 */
export function LocaleDirectionTestProviders({
  children,
  route,
}: Readonly<{ children: ReactNode; route?: string }>) {
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      }),
    []
  )
  const routedChildren = route ? (
    <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
  ) : (
    children
  )

  return (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <LocaleProvider>{routedChildren}</LocaleProvider>
      </TestApiProvider>
    </QueryClientProvider>
  )
}
