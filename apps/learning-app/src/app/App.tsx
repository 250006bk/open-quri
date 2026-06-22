import { useMemo } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { Auth0Provider } from '@auth0/auth0-react'
import createQueryClient from 'openapi-react-query'
import AuthGuard from '@/components/AuthGuard'
import AuthApiProvider from '@/components/AuthApiProvider'
import LocalApiProvider from '@/components/LocalApiProvider'
import { api } from '@/lib/api'
import { resolveApiMode } from '@/lib/apiMode'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { t } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import AppProvider from './provider'
import AppRoutes from './routes'

const mswNoopLogout = () => {}

/** MSW モード用：認証なし client を ApiContext で提供 */
function MswApiProvider({ children }: { children: React.ReactNode }) {
  // MswApiProvider は AppShell の親側に位置しており、`<div key={locale}>` の
  // remount は届かない。locale を直接購読することで、設定モーダルで言語を切り替
  // えた瞬間に MswApiProvider 自身が再 render され、userName が新しい locale で
  // 評価される。consumer はサイドバー footer のユーザー名のみのため、毎 render
  // で新規 object を作るコストは無視できる (useMemo を外している)。
  useLocaleStore((s) => s.locale)
  const $api = useMemo(() => createQueryClient(api), [])
  const apiContextValue = useMemo(() => ({ api: $api, client: api }), [$api])
  const mswAuthUser = { userName: t('auth_msw_user_name'), onLogout: mswNoopLogout }
  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={mswAuthUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}

function App() {
  const mode = resolveApiMode()

  // MSW モード時（VITE_API_BASE_URL 未設定）は Auth0 をバイパスする
  if (mode === 'mock') {
    return (
      <AppProvider>
        <BrowserRouter>
          <MswApiProvider>
            <AppRoutes />
          </MswApiProvider>
        </BrowserRouter>
      </AppProvider>
    )
  }

  // ローカル demo-api モード（VITE_API_BASE_URL 設定 + Auth0 変数なし）
  if (mode === 'local') {
    return (
      <AppProvider>
        <BrowserRouter>
          <LocalApiProvider>
            <AppRoutes />
          </LocalApiProvider>
        </BrowserRouter>
      </AppProvider>
    )
  }

  const domain = import.meta.env.VITE_AUTH0_DOMAIN
  const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID
  const audience = import.meta.env.VITE_AUTH0_AUDIENCE

  const missing = [
    !domain && 'VITE_AUTH0_DOMAIN',
    !clientId && 'VITE_AUTH0_CLIENT_ID',
    !audience && 'VITE_AUTH0_AUDIENCE',
  ].filter(Boolean)

  if (missing.length > 0) {
    throw new Error(t('auth_env_missing', { names: missing.join(', ') }))
  }

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience,
      }}
    >
      <AppProvider>
        <BrowserRouter>
          <AuthGuard>
            <AuthApiProvider>
              <AppRoutes />
            </AuthApiProvider>
          </AuthGuard>
        </BrowserRouter>
      </AppProvider>
    </Auth0Provider>
  )
}

export default App
