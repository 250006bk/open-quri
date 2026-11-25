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

/** AuthGuard の中で使う。users 行の未作成で 409 になる race を防ぐため、PUT /v1/users/me の成功まで children を出さない (issue #828)。 */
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
          // 初回 page_view もアカウント単位で名寄せするため、user_id を先に設定する (initAnalytics の send_page_view: false と対)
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
