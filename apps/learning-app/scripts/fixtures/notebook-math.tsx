import { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// 静的 import だと CSS のレイヤー順が実アプリと変わるため、CSS → viewer の順で動的 import する
const host = new URLSearchParams(location.search).get('host')
await (host === 'app' ? import('../../src/index.css') : import('./notebook-math-plain-host.css'))
const { NotebookViewer } = await import('@quri/material-viewer')

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <div className="h-screen">
      <Suspense fallback={null}>
        <NotebookViewer url={new URL('./notebook-math.ipynb', import.meta.url).href} />
      </Suspense>
    </div>
  </QueryClientProvider>
)
