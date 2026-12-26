import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import ErrorCard from '@/components/ErrorCard'
import type { FallbackProps } from 'react-error-boundary'
import { t, useTranslation } from '@/i18n/messages'

function isApiError(error: unknown): error is { detail: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'detail' in error &&
    typeof (error as { detail: unknown }).detail === 'string'
  )
}

function getApiErrorMessage(detail: string): string {
  // サーバー由来の detail prefix で specific 404 系を分岐し、それ以外は generic 5xx に揃える。
  if (detail.startsWith('Course not found')) return t('errors_course_not_found_description')
  if (detail.startsWith('Lecture not found')) return t('errors_lecture_not_found_description')
  if (detail.startsWith('Material not found')) return t('errors_material_not_found_description')
  if (detail.startsWith('Project not found')) return t('errors_project_not_found_description')
  return t('errors_server_description')
}

function getUserMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return t('errors_network_description')
  }
  if (isApiError(error)) {
    return getApiErrorMessage(error.detail)
  }
  return t('errors_unexpected_description')
}

export default function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const t = useTranslation()
  return (
    <ErrorCard message={getUserMessage(error)}>
      <Button className="w-full" onClick={resetErrorBoundary}>
        <RotateCcw className="size-4" />
        {t('errors_retry_button')}
      </Button>
    </ErrorCard>
  )
}
