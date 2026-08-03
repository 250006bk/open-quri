import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import createQueryClient from 'openapi-react-query'
import { Loader2 } from 'lucide-react'
import { createAuthenticatedClient } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { EnsureUserErrorScreen } from '@/components/screen/auth/ensure-user-error-screen'
import { formatErrorDiagnostic } from '@/lib/diagnostics'
import { setAnalyticsUserId, clearAnalyticsUserId, sendInitialPageView } from '@/lib/analytics'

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
 *
 * 失敗時は診断コード (formatErrorDiagnostic) を画面に表示する。受講生は開発者
 * ツールを開けないことが多く、エラー画面のスクリーンショットだけで「トークン
 * 取得失敗 / API エラー / ネットワーク・CORS」を切り分けられるようにするため。
 */
export default function AuthApiProvider({ children }: { children: ReactNode }) {
  const { user, getAccessTokenSilently, logout, loginWithRedirect } = useAuth0()
  const [ensureState, setEnsureState] = useState<EnsureUserState>('pending')
  const [errorDetail, setErrorDetail] = useState<string | null>(null)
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
          setErrorDetail(formatErrorDiagnostic(response.error))
          setEnsureState('failed')
        } else {
          // user_id を先に設定してから page_view を送ることで、初回 page_view も
          // アカウント単位で名寄せできるようにする (initAnalytics の send_page_view: false と対)
          setAnalyticsUserId(response.data.external_id)
          sendInitialPageView()
          setEnsureState('ready')
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.warn('Failed to ensure current user', error)
        setErrorDetail(formatErrorDiagnostic(error))
        setEnsureState('failed')
      })
    return () => {
      cancelled = true
    }
  }, [fetchClient, retryCount])

  const handleRetry = useCallback(() => {
    // pending 状態に戻してから retryCount を進め、useEffect の PUT 再発火を誘発する
    setEnsureState('pending')
    setErrorDetail(null)
    setRetryCount((c) => c + 1)
  }, [])

  const authUser = useMemo(
    () => ({
      userName: user?.name ?? user?.email ?? '',
      onLogout: () => {
        clearAnalyticsUserId()
        logout({ logoutParams: { returnTo: window.location.origin } })
      },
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
    return <EnsureUserErrorScreen errorDetail={errorDetail} onRetry={handleRetry} />
  }

  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={authUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
