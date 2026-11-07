import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/i18n/messages'

interface ErrorDiagnosticProps {
  /** 診断コード (formatErrorDiagnostic の結果)。null のときは何も表示しない。 */
  errorDetail: string | null
}

/**
 * エラー画面共通の診断情報ブロック。
 *
 * 診断コードを画面に表示し (スクリーンショットでの共有用)、時刻・URL・UserAgent
 * を含むテキストをコピーできるようにする。AuthApiProvider / AuthGuard / 全体の
 * ErrorBoundary など複数のエラー表示で再利用する。
 */
export default function ErrorDiagnostic({ errorDetail }: ErrorDiagnosticProps) {
  const t = useTranslation()
  const [copied, setCopied] = useState(false)

  if (errorDetail === null) return null

  const handleCopy = () => {
    const diagnostic = [
      `code: ${errorDetail}`,
      `time: ${new Date().toISOString()}`,
      `url: ${window.location.href}`,
      `ua: ${navigator.userAgent}`,
    ].join('\n')
    void navigator.clipboard?.writeText(diagnostic)
    setCopied(true)
  }

  return (
    <div className="w-full space-y-2">
      <p className="text-left text-xs leading-relaxed text-secondary-foreground">
        {t('errors_diagnostic_label')}
      </p>
      <pre
        data-testid="error-diagnostic-detail"
        className="overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-border bg-muted/50 px-3 py-2 text-left font-mono text-xs leading-relaxed text-secondary-foreground"
      >
        {errorDetail}
      </pre>
      <Button variant="outline" size="sm" className="w-full" onClick={handleCopy}>
        {copied ? t('errors_diagnostic_copied_button') : t('errors_diagnostic_copy_button')}
      </Button>
    </div>
  )
}
