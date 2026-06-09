import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

export default function AppProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              // APIエラー（{ detail: string }）はリトライしない
              if (typeof error === 'object' && error !== null && 'detail' in error) {
                return false
              }
              return failureCount < 3
            },
          },
        },
      })
  )

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
