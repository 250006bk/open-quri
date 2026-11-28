import { type ReactNode } from 'react'
import { useAuth } from '@quri/auth-react'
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
  const auth = useAuth()

  if (auth.status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (auth.status === 'error') {
    // 通信の失敗はログインし直しても直らない。セッションは残してあるので、再読み込みで取り直す
    const isNetworkError = auth.error.code === 'network_error'
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <div className="space-y-1">
            <p className="text-xl font-semibold">
              {t(isNetworkError ? 'auth_network_error_title' : 'auth_error_title')}
            </p>
            <p className="text-sm text-secondary-foreground">
              {t(isNetworkError ? 'auth_network_error_description' : 'auth_error_description')}
            </p>
          </div>
          <ErrorDiagnostic errorDetail={formatErrorDiagnostic(auth.error)} />
          {isNetworkError ? (
            <Button className="w-full" onClick={() => window.location.reload()}>
              {t('auth_network_error_reload')}
            </Button>
          ) : (
            <Button className="w-full" onClick={() => auth.login()}>
              {t('auth_error_back_to_login')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (auth.status === 'unauthenticated') {
    return <LoginPage />
  }

  return <>{children}</>
}
