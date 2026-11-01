import { Suspense } from 'react'
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { MaterialPreview } from '@/features/course'
import { isDocumentNotFoundError } from '@/lib/api'
import { useTranslation } from '@/i18n/messages'
import { ContentPreviewDialog } from './content-preview-dialog'

export type CitationPreviewDialogProps = {
  /** 表示中の引用元。null なら閉じている。 */
  source: CitationSourceItem | null
  onClose: () => void
}

const PREVIEW_MESSAGE_CLASS = 'flex h-64 items-center justify-center text-sm text-muted-foreground'

/**
 * プレビューの取得失敗の案内。ドキュメントの削除・アクセス範囲外は再試行しても変わらないので、
 * 読み込み失敗とは分けて案内する。
 */
function CitationPreviewErrorFallback({ error }: FallbackProps) {
  const t = useTranslation()
  return (
    <div className={PREVIEW_MESSAGE_CLASS}>
      {isDocumentNotFoundError(error)
        ? t('material_document_unavailable')
        : t('material_preview_load_error')}
    </div>
  )
}

/**
 * 引用元カードのクリックで、回答が参照した教材のドキュメントを該当ページから開くプレビュー。
 * 表示言語を変えた後も引用のドキュメント・箇所を開き、別のドキュメントへは置き換えない。
 */
export function CitationPreviewDialog({ source, onClose }: CitationPreviewDialogProps) {
  const t = useTranslation()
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
            resetKeys={[source.materialId, source.documentId]}
            FallbackComponent={CitationPreviewErrorFallback}
          >
            <Suspense fallback={<div className={PREVIEW_MESSAGE_CLASS}>{t('common_loading')}</div>}>
              <MaterialPreview
                materialId={source.materialId}
                documentId={source.documentId}
                initialPage={source.pageNumber}
              />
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
