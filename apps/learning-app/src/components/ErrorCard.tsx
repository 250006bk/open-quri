import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'

interface ErrorCardProps {
  message: string
  children?: ReactNode
}

export default function ErrorCard({ message, children }: ErrorCardProps) {
  const t = useTranslation()
  return (
    <div className="flex min-h-[40vh] items-center justify-center px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-card p-6 text-center">
        <AlertCircle className="size-8 text-destructive" />
        <div className="space-y-1">
          <p className="text-xl font-semibold">{t('errors_app_title')}</p>
          <p className="text-sm leading-relaxed text-secondary-foreground">{message}</p>
        </div>
        {children}
      </div>
    </div>
  )
}
