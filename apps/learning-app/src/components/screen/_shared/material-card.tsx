import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ExternalLink, FileText, NotebookText } from 'lucide-react'
import { t } from '@/i18n/messages'
import { fileTypeLabel } from '@/lib/file-type-label'

export type MaterialFileType = 'pdf' | 'ipynb' | 'txt' | null

export type MaterialCardProps = {
  title: string
  documentType: 'file' | 'link'
  fileType: MaterialFileType
  thumbnailUrl: string | null
  description?: string
  notice?: ReactNode
  actions?: ReactNode
  onClick?: () => void
  onThumbnailError?: () => void
}

function MaterialTypeIcon({
  documentType,
  fileType,
}: Pick<MaterialCardProps, 'documentType' | 'fileType'>) {
  const iconClassName = 'size-10'
  const label = fileTypeLabel(documentType, fileType) ?? t('material_filetype_file')

  if (documentType === 'link') {
    return (
      <span role="img" aria-label={label} className="flex flex-col items-center gap-2">
        <ExternalLink className={iconClassName} aria-hidden="true" />
        <span className="text-xs font-medium">{t('material_filetype_short_external_link')}</span>
      </span>
    )
  }

  if (fileType === 'ipynb') {
    return (
      <span role="img" aria-label={label} className="flex flex-col items-center gap-2">
        <NotebookText className={iconClassName} aria-hidden="true" />
        <span className="text-xs font-medium">{t('material_filetype_short_notebook')}</span>
      </span>
    )
  }

  const shortLabel =
    fileType === 'pdf'
      ? t('material_filetype_short_pdf')
      : fileType === 'txt'
        ? t('material_filetype_short_text')
        : t('material_filetype_short_file')
  return (
    <span role="img" aria-label={label} className="flex flex-col items-center gap-2">
      <FileText className={iconClassName} aria-hidden="true" />
      <span className="text-xs font-medium">{shortLabel}</span>
    </span>
  )
}

export function MaterialCard({
  title,
  documentType,
  fileType,
  thumbnailUrl,
  description,
  notice,
  actions,
  onClick,
  onThumbnailError,
}: MaterialCardProps) {
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null)
  const hasRequestedThumbnailRefresh = useRef(false)
  const showsThumbnail =
    documentType === 'file' &&
    fileType === 'pdf' &&
    thumbnailUrl != null &&
    thumbnailUrl !== failedThumbnailUrl

  const content = (
    <>
      <div className={actions ? 'min-w-0 p-4 pr-14' : 'min-w-0 p-4'}>
        <div className="truncate text-sm font-medium text-foreground">{title}</div>
        {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
        {notice && (
          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{notice}</div>
        )}
      </div>
      <div className="mx-3 mb-3 flex aspect-[8/5] items-center justify-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground">
        {showsThumbnail ? (
          <img
            src={thumbnailUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-contain"
            onError={() => {
              setFailedThumbnailUrl(thumbnailUrl)
              if (!hasRequestedThumbnailRefresh.current) {
                hasRequestedThumbnailRefresh.current = true
                onThumbnailError?.()
              }
            }}
          />
        ) : (
          <MaterialTypeIcon documentType={documentType} fileType={fileType} />
        )}
      </div>
    </>
  )

  return (
    <div className="relative h-full overflow-hidden rounded-xl border border-border bg-card transition-colors has-[[data-card-body]:hover]:bg-muted/40">
      {onClick ? (
        <button
          type="button"
          data-card-body
          onClick={onClick}
          className="block size-full cursor-pointer text-left"
        >
          {content}
        </button>
      ) : (
        <div data-card-body className="size-full text-left">
          {content}
        </div>
      )}
      {actions && <div className="absolute top-3 right-3">{actions}</div>}
    </div>
  )
}
