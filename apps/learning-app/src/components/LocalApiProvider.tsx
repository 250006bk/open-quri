// AuthApiProvider の demo-api 版。本家 quri からのコピー追従で衝突しないよう、元ファイルを触らず複製した open-quri 限定のもの。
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
