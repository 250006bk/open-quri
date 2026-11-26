import { useCallback, useMemo } from 'react'
import { BrowserRouter, useNavigate } from 'react-router-dom'
import { Auth0AuthProvider } from '@quri/auth-react/auth0'
import { OidcAuthProvider } from '@quri/auth-react/oidc'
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

/** ログインから戻ったら login に渡した returnTo へ移る。useNavigate を使うので BrowserRouter の内側に置く */
function useNavigateAfterLogin() {
  const navigate = useNavigate()
  return useCallback(
    (returnTo: string | undefined) => navigate(resolveReturnTo(returnTo), { replace: true }),
    [navigate]
  )
}

function Auth0LoginProvider({
  domain,
  clientId,
  audience,
  children,
}: Readonly<{
  domain: string
  clientId: string
  audience: string
  children: React.ReactNode
}>) {
  const onLoginComplete = useNavigateAfterLogin()
  return (
    <Auth0AuthProvider
      domain={domain}
      clientId={clientId}
      audience={audience}
      redirectUri={window.location.origin}
      onLoginComplete={onLoginComplete}
    >
      {children}
    </Auth0AuthProvider>
  )
}

function OidcLoginProvider({
  authority,
  clientId,
  children,
}: Readonly<{
  authority: string
  clientId: string
  children: React.ReactNode
}>) {
  const onLoginComplete = useNavigateAfterLogin()
  return (
    <OidcAuthProvider
      authority={authority}
      clientId={clientId}
      redirectUri={window.location.origin}
      onLoginComplete={onLoginComplete}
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

  // MSW モード時（VITE_API_BASE_URL 未設定）はログインしない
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

  // ローカル demo-api モード（VITE_API_BASE_URL 設定 + ログインの変数なし）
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
    // tenant.auth0.com のようにスキームなしで書くと、discovery をアプリ自身の origin から引いてしまう
    if (!authority.startsWith('https://')) {
      throw new Error(t('auth_env_invalid_url', { name: 'VITE_OIDC_AUTHORITY' }))
    }
    return (
      <BrowserRouter>
        <OidcLoginProvider authority={authority} clientId={oidcClientId}>
          <AuthenticatedApp />
        </OidcLoginProvider>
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
      <Auth0LoginProvider domain={domain} clientId={clientId} audience={audience}>
        <AuthenticatedApp />
      </Auth0LoginProvider>
    </BrowserRouter>
  )
}

export default App
