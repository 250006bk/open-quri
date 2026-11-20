import { type ReactNode } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ErrorDiagnostic from '@/components/ErrorDiagnostic'
import LoginPage from '@/pages/LoginPage'
import { formatErrorDiagnostic } from '@/lib/diagnostics'
import { useTranslation } from '@/i18n/messages'

interface AuthGuardProps {
  children: ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const t = useTranslation()
  const { isAuthenticated, isLoading, error, loginWithRedirect } = useAuth0()

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <div className="space-y-1">
            <p className="text-xl font-semibold">{t('auth_error_title')}</p>
            <p className="text-sm text-secondary-foreground">{t('auth_error_description')}</p>
          </div>
          <ErrorDiagnostic errorDetail={formatErrorDiagnostic(error)} />
          <Button className="w-full" onClick={() => loginWithRedirect()}>
            {t('auth_error_back_to_login')}
          </Button>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginPage />
  }

  return <>{children}</>
}
