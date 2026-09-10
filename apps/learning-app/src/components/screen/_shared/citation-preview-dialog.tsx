import { Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { MaterialPreview } from '@/features/course'
import { t } from '@/i18n/messages'
import { ContentPreviewDialog } from './content-preview-dialog'

export type CitationPreviewDialogProps = {
  /** 表示中の引用元。null なら閉じている。 */
  source: CitationSourceItem | null
  onClose: () => void
}

/** 引用元カードのクリックで、その教材を該当ページから開くプレビュー。 */
export function CitationPreviewDialog({ source, onClose }: CitationPreviewDialogProps) {
  return (
    <ContentPreviewDialog
      open={source !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={source?.title ?? ''}
      preview={
        source && (
          <ErrorBoundary
            resetKeys={[source.materialId]}
            fallback={
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                {t('material_preview_load_error')}
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                  {t('common_loading')}
                </div>
              }
            >
              <MaterialPreview materialId={source.materialId} initialPage={source.pageNumber} />
            </Suspense>
          </ErrorBoundary>
        )
      }
      actions={
        source?.excerpt && (
          <blockquote className="max-h-32 w-full overflow-y-auto border-l-2 border-muted-foreground/30 pl-3 text-sm text-foreground">
            {source.excerpt}
          </blockquote>
        )
      }
    />
  )
}
