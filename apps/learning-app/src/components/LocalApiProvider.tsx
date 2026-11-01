/**
 * AuthApiProvider のローカル demo-api 版。
 * 本家（quri）に還流しない open-quri 限定の変更。
 * 本家からのコピー追従時のコンフリクトを最小化するため、既存ファイルを触らず複製している。
 *
 * Auth0 に依存せず、素の api クライアント（認証ヘッダなし）をそのまま使用する。
 * AuthApiProvider と同じ ensure-user フローで PUT /v1/users/me を実行する。
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import createQueryClient from 'openapi-react-query'
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react'
import { api } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { AuthUserProvider } from '@/lib/auth-context'
import { useLocaleStore } from '@/stores/localeStore'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/i18n/messages'

type EnsureUserState = 'pending' | 'ready' | 'failed'

const noop = () => {}

/**
 * ローカル demo-api モード用プロバイダー
 *
 * apps/demo-api（認証なし、http://localhost:8001）への接続に使用する。
 * PUT /v1/users/me 成功後に children を render する。
 * 失敗時は retry UI を表示し、ユーザーが進めないようにする。
 */
export default function LocalApiProvider({ children }: { children: ReactNode }) {
  const t = useTranslation()
  const [ensureState, setEnsureState] = useState<EnsureUserState>('pending')
  const [retryCount, setRetryCount] = useState(0)

  const $api = useMemo(() => createQueryClient(api), [])
  const apiContextValue = useMemo(() => ({ api: $api, client: api }), [$api])

  useEffect(() => {
    let cancelled = false
    api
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
  }, [retryCount])

  const handleRetry = useCallback(() => {
    // pending 状態に戻してから retryCount を進め、useEffect の PUT 再発火を誘発する
    setEnsureState('pending')
    setRetryCount((c) => c + 1)
  }, [])

  // locale 変化時に userName を再評価するため購読する
  useLocaleStore((s) => s.locale)
  const localUser = { userName: t('auth_local_user_name'), onLogout: noop }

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
      <AuthUserProvider value={localUser}>{children}</AuthUserProvider>
    </ApiProvider>
  )
}
