import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import createQueryClient from 'openapi-react-query'
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react'
import { createAuthenticatedClient } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n/messages'

type EnsureUserState = 'pending' | 'ready' | 'failed'

/**
 * Auth0 トークンを API リクエストに自動付与するプロバイダー
 *
 * AuthGuard の中で使用すること（isAuthenticated が保証される前提）。
 * 認証付き openapi-react-query クライアントを ApiContext で提供する。
 *
 * PUT /v1/users/me が成功して始めて children を render する。失敗時 (network /
 * 5xx 等) は retry UI を表示し、ユーザーが進めないようにする。これは users 行
 * 未作成のまま GET /v1/users/me/settings 等が走り 409 user_not_provisioned に
 * なる race を防ぐため (issue #828)。
 */
export default function AuthApiProvider({ children }: { children: ReactNode }) {
  const { user, getAccessTokenSilently, logout, loginWithRedirect } = useAuth0()
  const [ensureState, setEnsureState] = useState<EnsureUserState>('pending')
  const [retryCount, setRetryCount] = useState(0)

  const fetchClient = useMemo(
    () =>
      createAuthenticatedClient(getAccessTokenSilently, () => {
        const returnTo = window.location.pathname + window.location.search
        loginWithRedirect({ appState: { returnTo } })
      }),
    [getAccessTokenSilently, loginWithRedirect]
  )

  const $api = useMemo(() => createQueryClient(fetchClient), [fetchClient])

  const apiContextValue = useMemo(() => ({ api: $api, client: fetchClient }), [$api, fetchClient])

  useEffect(() => {
    let cancelled = false
    fetchClient
      .PUT('/v1/users/me')
      .then((response) => {
        if (cancelled) return
        if (response.error !== undefined) {
          console.warn('Failed to ensure current user', response.error)
          setEnsureState('failed')
        } else {
          setEnsureState('ready')
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.warn('Failed to ensure current user', error)
        setEnsureState('failed')
      })
    return () => {
      cancelled = true
    }
  }, [fetchClient, retryCount])

  const handleRetry = useCallback(() => {
    // pending 状態に戻してから retryCount を進め、useEffect の PUT 再発火を誘発する
    setEnsureState('pending')
    setRetryCount((c) => c + 1)
  }, [])

  const authUser = useMemo(
    () => ({
      userName: user?.name ?? user?.email ?? '',
      onLogout: () => logout({ logoutParams: { returnTo: window.location.origin } }),
    }),
    [user?.name, user?.email, logout]
  )

  if (ensureState === 'pending') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (ensureState === 'failed') {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <div className="space-y-1">
            <p className="text-xl font-semibold">{t('auth_ensure_user_failed_title')}</p>
            <p className="text-sm leading-relaxed text-secondary-foreground">
              {t('auth_ensure_user_failed_description')}
            </p>
          </div>
          <Button className="w-full" onClick={handleRetry}>
            <RotateCcw className="size-4" />
            {t('errors_retry_button')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={authUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
