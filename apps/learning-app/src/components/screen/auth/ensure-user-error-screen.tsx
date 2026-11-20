import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ErrorDiagnostic from '@/components/ErrorDiagnostic'
import { useTranslation } from '@/i18n/messages'

interface EnsureUserErrorScreenProps {
  /** 失敗の切り分け用診断コード（例: `auth consent_required`, `api 500: ...`）。null なら診断ブロックを出さない */
  errorDetail: string | null
  /** 再試行ボタン押下時 */
  onRetry: () => void
}

/** 受講生は開発者ツールを開けないことが多いので、スクリーンショットだけで失敗を切り分けられるよう診断コードを出す */
export function EnsureUserErrorScreen({ errorDetail, onRetry }: EnsureUserErrorScreenProps) {
  const t = useTranslation()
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
        <ErrorDiagnostic errorDetail={errorDetail} />
        <Button className="w-full" onClick={onRetry}>
          <RotateCcw className="size-4" />
          {t('errors_retry_button')}
        </Button>
      </div>
    </div>
  )
}
