import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ErrorDiagnostic from '@/components/ErrorDiagnostic'
import { useTranslation } from '@/i18n/messages'

interface EnsureUserErrorScreenProps {
  /**
   * 失敗の切り分け用診断コード (例: `auth consent_required`, `api 500: ...`,
   * `TypeError: Failed to fetch`)。null のときは診断ブロックを表示しない。
   */
  errorDetail: string | null
  /** 再試行ボタン押下時 */
  onRetry: () => void
}

/**
 * ユーザー登録 (PUT /v1/users/me) に失敗したときの全画面エラー。
 *
 * 受講生は開発者ツールを開けないことが多いため、診断コード (errorDetail) を画面
 * に表示し、エラー画面のスクリーンショットだけで「トークン取得失敗 / API エラー
 * / ネットワーク・CORS」を切り分けられるようにする。
 */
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
