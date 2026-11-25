import { AlertCircle, RotateCcw } from 'lucide-react'
import type { FallbackProps } from 'react-error-boundary'
import { Button } from '@/components/ui/button'
import ErrorDiagnostic from '@/components/ErrorDiagnostic'
import { formatErrorDiagnostic } from '@/lib/diagnostics'
import { useTranslation } from '@/i18n/messages'

/** AuthGuard より外側の失敗でも白画面にせず診断コードを出すため、壊れうる Auth0 / Router の context に依存しない。 */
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
