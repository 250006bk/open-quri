import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import createQueryClient from 'openapi-react-query'
import { Loader2 } from 'lucide-react'
import { createAuthenticatedClient, isApiError } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { EnsureUserErrorScreen } from '@/components/screen/auth/ensure-user-error-screen'

type EnsureUserState = 'pending' | 'ready' | 'failed'

/**
 * PUT /v1/users/me の失敗内容を診断用の短い文字列に変換する。
 *
 * 受講生は開発者ツールを開けないことが多いため、失敗の切り分けに必要な情報
 * (どの段階で何が起きたか) をエラー画面に表示してスクリーンショットだけで原因
 * が分かるようにする。
 *
 * - `api <status>: <detail>`: API が HTTP エラー応答を返した (API には到達している)
 * - `auth <code>: <description>`: Auth0 のトークン取得に失敗 (login_required 等)
 * - `<Error名>: <message>`: ネットワーク/CORS 等の例外 (例 `TypeError: Failed to fetch`)
 */
function formatEnsureUserError(error: unknown): string {
  if (isApiError(error)) {
    return `api ${error.status}: ${error.detail}`
  }
  if (error instanceof Object && 'error' in error) {
    const code = String((error as { error: unknown }).error)
    const description =
      'error_description' in error
        ? String((error as { error_description: unknown }).error_description)
        : ''
    return description ? `auth ${code}: ${description}` : `auth ${code}`
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  return String(error)
}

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
 * 失敗時は診断情報 (formatEnsureUserError) を画面に表示する。受講生は開発者
 * ツールを開けないことが多く、エラー画面のスクリーンショットだけで「トークン
 * 取得失敗 / API エラー / ネットワーク・CORS」の切り分けができるようにするため。
 */
export default function AuthApiProvider({ children }: { children: ReactNode }) {
  const { user, getAccessTokenSilently, logout, loginWithRedirect } = useAuth0()
  const [ensureState, setEnsureState] = useState<EnsureUserState>('pending')
  const [errorDetail, setErrorDetail] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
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
          setErrorDetail(formatEnsureUserError(response.error))
          setEnsureState('failed')
        } else {
          setEnsureState('ready')
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.warn('Failed to ensure current user', error)
        setErrorDetail(formatEnsureUserError(error))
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
    setCopied(false)
    setRetryCount((c) => c + 1)
  }, [])

  const handleCopyDetail = useCallback(() => {
    if (errorDetail === null) return
    const diagnostic = [
      `code: ${errorDetail}`,
      `time: ${new Date().toISOString()}`,
      `url: ${window.location.href}`,
      `ua: ${navigator.userAgent}`,
    ].join('\n')
    void navigator.clipboard?.writeText(diagnostic)
    setCopied(true)
  }, [errorDetail])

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
      <EnsureUserErrorScreen
        errorDetail={errorDetail}
        copied={copied}
        onRetry={handleRetry}
        onCopyDetail={handleCopyDetail}
      />
    )
  }

  return (
    <ApiProvider value={apiContextValue}>
      <AuthUserProvider value={authUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
