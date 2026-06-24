import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
import './index.css'
import App from './app/App.tsx'
import RootErrorFallback from './components/RootErrorFallback'
import { useThemeStore } from './stores/themeStore'
import { initAnalytics } from './lib/analytics'

// Apply persisted theme before first render
useThemeStore.getState()

// 本番ビルドかつ VITE_GA_MEASUREMENT_ID 設定済みのときのみ GA4 を読み込む
initAnalytics()

// Start MSW in development mode (only when API is not configured)
async function enableMocking() {
  // Skip mocking if:
  // 1. Not in development mode
  // 2. API base URL is configured (e.g., Docker Compose environment)
  if (import.meta.env.MODE !== 'development') {
    return
  }

  if (import.meta.env.VITE_API_BASE_URL) {
    console.log('[MSW] Skipped: Using real API at', import.meta.env.VITE_API_BASE_URL)
    return
  }

  const { worker } = await import('./mocks/browser')
  console.log('[MSW] Enabled: Using mock handlers')

  return worker.start({
    onUnhandledRequest: 'bypass',
  })
}

enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary FallbackComponent={RootErrorFallback}>
        <App />
      </ErrorBoundary>
    </StrictMode>
  )
})
