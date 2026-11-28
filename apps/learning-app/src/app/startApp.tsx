import { StrictMode, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
import '@/index.css'
import App from './App'
import { ShellContext } from './shell'
import RootErrorFallback from '@/components/RootErrorFallback'
import { useThemeStore } from '@/stores/themeStore'
import { initAnalytics } from '@/lib/analytics'

// Start MSW in development mode (only when API is not configured)
async function enableMocking() {
  // MODE は desktop にもなるので、開発サーバーかどうかで見る
  if (!import.meta.env.DEV) {
    return
  }

  if (import.meta.env.VITE_API_BASE_URL) {
    console.log('[MSW] Skipped: Using real API at', import.meta.env.VITE_API_BASE_URL)
    return
  }

  const { worker } = await import('@/mocks/browser')
  console.log('[MSW] Enabled: Using mock handlers')

  return worker.start({
    onUnhandledRequest: 'bypass',
  })
}

// エントリポイント（Web 版・デスクトップ版）から、窓の配置を受け持つシェルを渡して起動する
export function startApp(shell: ReactElement): void {
  // Apply persisted theme before first render
  useThemeStore.getState()

  // 本番ビルドかつ VITE_GA_MEASUREMENT_ID 設定済みのときのみ GA4 を読み込む
  initAnalytics()

  void enableMocking().then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary FallbackComponent={RootErrorFallback}>
          <ShellContext.Provider value={shell}>
            <App />
          </ShellContext.Provider>
        </ErrorBoundary>
      </StrictMode>
    )
  })
}
