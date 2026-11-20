import { AlertCircle, RotateCcw } from 'lucide-react'
import type { FallbackProps } from 'react-error-boundary'
import { Button } from '@/components/ui/button'
import ErrorDiagnostic from '@/components/ErrorDiagnostic'
import { formatErrorDiagnostic } from '@/lib/diagnostics'
import { useTranslation } from '@/i18n/messages'

/**
 * アプリ全体の最後の砦。render 中に throw された想定外の例外を捕捉する。
 *
 * AuthGuard / AuthApiProvider より外側 (環境変数チェックや Auth0Provider の
 * 初期化、各種 render エラー) で失敗すると、従来は白画面になり原因が一切残らな
 * かった。ここで診断コードを表示して、スクリーンショットでの原因切り分けを可能
 * にする。Auth0 / Router など壊れている可能性のある context には依存しない。
 */
export default function RootErrorFallback({ error }: FallbackProps) {
  const t = useTranslation()
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center">
        <AlertCircle className="size-8 text-destructive" />
        <div className="space-y-1">
          <p className="text-xl font-semibold">{t('errors_app_title')}</p>
          <p className="text-sm leading-relaxed text-secondary-foreground">
            {t('errors_unexpected_description')}
          </p>
        </div>
        <ErrorDiagnostic errorDetail={formatErrorDiagnostic(error)} />
        <Button className="w-full" onClick={() => window.location.reload()}>
          <RotateCcw className="size-4" />
          {t('errors_reload_button')}
        </Button>
      </div>
    </div>
  )
}
