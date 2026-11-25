import { useCallback, useMemo } from 'react'
import { BrowserRouter, useNavigate } from 'react-router-dom'
import { Auth0Provider, type AppState } from '@auth0/auth0-react'
import { OidcAuthProvider } from '@quri/auth'
import createQueryClient from 'openapi-react-query'
import AuthGuard from '@/components/AuthGuard'
import AuthApiProvider from '@/components/AuthApiProvider'
import LocalApiProvider from '@/components/LocalApiProvider'
import { api } from '@/lib/api'
import { resolveApiMode } from '@/lib/apiMode'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { resolveReturnTo } from '@/lib/returnTo'
import { useTranslation } from '@/i18n/messages'
import AppProvider from './provider'
import AppRoutes from './routes'
import { LocaleProvider } from './LocaleProvider'
import { LocaleBootstrapGate } from './LocaleBootstrapGate'

const mswNoopLogout = () => {}

/** MSW モード用：認証なし client を ApiContext で提供 */
function MswApiProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslation()
  // 表示名は locale 切替後に再評価する。
  const $api = useMemo(() => createQueryClient(api), [])
  const apiContextValue = useMemo(() => ({ api: $api, client: api }), [$api])
  const mswAuthUser = { userName: t('auth_msw_user_name'), onLogout: mswNoopLogout }
  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={mswAuthUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}

/** onRedirectCallback で useNavigate を使うため、Auth0Provider を BrowserRouter の内側で組み立てる。 */
function Auth0ProviderWithNavigate({
  domain,
  clientId,
  audience,
  children,
}: {
  domain: string
  clientId: string
  audience: string
  children: React.ReactNode
}) {
  const navigate = useNavigate()

  const onRedirectCallback = useCallback(
    (appState?: AppState) => {
      navigate(resolveReturnTo(appState?.returnTo), { replace: true })
    },
    [navigate]
  )

  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience,
      }}
      onRedirectCallback={onRedirectCallback}
    >
      {children}
    </Auth0Provider>
  )
}

/** onRedirectCallback で useNavigate を使うため、OidcAuthProvider を BrowserRouter の内側で組み立てる。 */
function OidcAuthProviderWithNavigate({
  authority,
  clientId,
  children,
}: {
  authority: string
  clientId: string
  children: React.ReactNode
}) {
  const navigate = useNavigate()

  const onRedirectCallback = useCallback(
    (appState?: AppState) => {
      navigate(resolveReturnTo(appState?.returnTo), { replace: true })
    },
    [navigate]
  )

  return (
    <OidcAuthProvider
      authority={authority}
      clientId={clientId}
      redirectUri={window.location.origin}
      onRedirectCallback={onRedirectCallback}
    >
      {children}
    </OidcAuthProvider>
  )
}

/** 認証済みの API モード（auth0 / oidc）で共通の画面の組み立て */
function AuthenticatedApp() {
  return (
    <AppProvider>
      <AuthGuard>
        <AuthApiProvider>
          <LocaleBootstrappedAppRoutes />
        </AuthApiProvider>
      </AuthGuard>
    </AppProvider>
  )
}

/** すべての API モードで locale を解決してから route を表示する。 */
function LocaleBootstrappedAppRoutes() {
  return (
    <LocaleProvider>
      <LocaleBootstrapGate>
        <AppRoutes />
      </LocaleBootstrapGate>
    </LocaleProvider>
  )
}

function App() {
  const t = useTranslation()
  const mode = resolveApiMode()

  // MSW モード時（VITE_API_BASE_URL 未設定）は Auth0 をバイパスする
  if (mode === 'mock') {
    return (
      <BrowserRouter>
        <AppProvider>
          <MswApiProvider>
            <LocaleBootstrappedAppRoutes />
          </MswApiProvider>
        </AppProvider>
      </BrowserRouter>
    )
  }

  // ローカル demo-api モード（VITE_API_BASE_URL 設定 + Auth0 変数なし）
  if (mode === 'local') {
    return (
      <BrowserRouter>
        <AppProvider>
          <LocalApiProvider>
            <LocaleBootstrappedAppRoutes />
          </LocalApiProvider>
        </AppProvider>
      </BrowserRouter>
    )
  }

  // OidcAuthProvider は useAuth0() と同じ形のコンテキストを提供するので、AuthGuard 以下はそのまま使う
  if (mode === 'oidc') {
    const authority = import.meta.env.VITE_OIDC_AUTHORITY
    const oidcClientId = import.meta.env.VITE_OIDC_CLIENT_ID
    const missingOidc = [
      !authority && 'VITE_OIDC_AUTHORITY',
      !oidcClientId && 'VITE_OIDC_CLIENT_ID',
    ].filter(Boolean)
    if (missingOidc.length > 0) {
      throw new Error(t('auth_env_missing', { names: missingOidc.join(', ') }))
    }
    return (
      <BrowserRouter>
        <OidcAuthProviderWithNavigate authority={authority} clientId={oidcClientId}>
          <AuthenticatedApp />
        </OidcAuthProviderWithNavigate>
      </BrowserRouter>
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
    <BrowserRouter>
      <Auth0ProviderWithNavigate domain={domain} clientId={clientId} audience={audience}>
        <AuthenticatedApp />
      </Auth0ProviderWithNavigate>
    </BrowserRouter>
  )
}

export default App
