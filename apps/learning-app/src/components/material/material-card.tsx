import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, ExternalLink, FileSpreadsheet, FileText, NotebookText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { components } from '@quri/contracts/types'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useTranslation, type MessageKey } from '@/i18n/messages'
import { fileTypeLabel } from '@/lib/file-type-label'

export type MaterialFileType = components['schemas']['FileType']

export type MaterialCardProps = {
  title: string
  documentType: 'file' | 'link'
  fileType: MaterialFileType
  thumbnailUrl: string | null
  description?: string
  /** description の下の 2 行目に出す補足情報（例: 最終更新日時）。 */
  detail?: ReactNode
  /** メタ情報行の先頭に置く警告アイコンから表示する内容。 */
  notice?: ReactNode
  actions?: ReactNode
  /** 外部リンク教材の遷移先。指定時は新規タブで開くリンクとして扱う。 */
  href?: string
  onClick?: () => void
  onThumbnailError?: () => void
}

type FileDisplay = { Icon: LucideIcon; shortLabelKey: MessageKey }

const FILE_TYPE_DISPLAY: Record<NonNullable<MaterialFileType>, FileDisplay> = {
  pdf: { Icon: FileText, shortLabelKey: 'material_filetype_short_pdf' },
  ipynb: { Icon: NotebookText, shortLabelKey: 'material_filetype_short_notebook' },
  txt: { Icon: FileText, shortLabelKey: 'material_filetype_short_text' },
  xlsx: { Icon: FileSpreadsheet, shortLabelKey: 'material_filetype_short_excel' },
  docx: { Icon: FileText, shortLabelKey: 'material_filetype_short_word' },
}

const UNKNOWN_FILE_DISPLAY: FileDisplay = {
  Icon: FileText,
  shortLabelKey: 'material_filetype_short_file',
}

function MaterialTypeIcon({
  documentType,
  fileType,
}: Pick<MaterialCardProps, 'documentType' | 'fileType'>) {
  const t = useTranslation()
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

  // API が先に新しい形式を返し始めても、カードを壊さず「ファイル」として出す
  const { Icon, shortLabelKey } = (fileType && FILE_TYPE_DISPLAY[fileType]) ?? UNKNOWN_FILE_DISPLAY
  return (
    <span role="img" aria-label={label} className="flex flex-col items-center gap-2">
      <Icon className={iconClassName} aria-hidden="true" />
      <span className="text-xs font-medium">{t(shortLabelKey)}</span>
    </span>
  )
}

/** 教材の表紙と題名を表示し、省略された題名はホバーやキーボードで全文を確認できる。 */
export function MaterialCard({
  title,
  documentType,
  fileType,
  thumbnailUrl,
  description,
  detail,
  notice,
  actions,
  href,
  onClick,
  onThumbnailError,
}: MaterialCardProps) {
  const t = useTranslation()
  const bodyTag = href ? 'a' : onClick ? 'button' : 'div'
  const detailId = useId()
  const isPointerDown = useRef(false)
  const titleRef = useRef<HTMLDivElement>(null)
  const [isTitleOverflowing, setIsTitleOverflowing] = useState(false)
  const [isTitleTooltipOpen, setIsTitleTooltipOpen] = useState(false)
  const [isNoticeOpen, setIsNoticeOpen] = useState(false)
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null)
  const hasRequestedThumbnailRefresh = useRef(false)
  const showsThumbnail =
    documentType === 'file' &&
    fileType === 'pdf' &&
    thumbnailUrl != null &&
    thumbnailUrl !== failedThumbnailUrl

  useEffect(() => {
    const element = titleRef.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      setIsTitleOverflowing(element.scrollWidth > element.clientWidth)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [title, bodyTag])

  const content = (
    <>
      <div className="row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid p-4">
        <TooltipTrigger asChild>
          <div
            onPointerLeave={() => {
              if (!isTitleOverflowing) setIsTitleTooltipOpen(false)
            }}
            className={actions ? 'pe-10' : undefined}
          >
            <div
              ref={titleRef}
              tabIndex={isTitleOverflowing && bodyTag === 'div' ? 0 : undefined}
              className={cn(
                'overflow-hidden text-sm font-medium whitespace-nowrap text-foreground',
                isTitleOverflowing &&
                  '[mask-image:linear-gradient(to_right,black_calc(100%_-_1.5rem),transparent)] rtl:[mask-image:linear-gradient(to_left,black_calc(100%_-_1.5rem),transparent)]'
              )}
            >
              {title}
            </div>
          </div>
        </TooltipTrigger>
        <div
          className={cn(
            'mt-1 grid min-h-4 content-start text-xs text-muted-foreground max-lg:min-h-7',
            notice && 'ps-5 max-lg:ps-9'
          )}
        >
          <span className={cn('flex min-h-lh items-center', actions && 'pe-10')}>
            {description}
          </span>
          {/* 操作ボタンは題名と description の行にしか重ならないため、detail には右余白を掛けない */}
          {detail && (
            <span id={detailId} className="flex min-h-lh items-center">
              {detail}
            </span>
          )}
        </div>
      </div>
      {/* 同じ行のカードは高さが揃うため、表紙を下端に寄せる。メタ情報行の行数がカードごとに違っても表紙の位置は揃う */}
      <div className="mx-3 mb-3 flex aspect-[8/5] items-center justify-center self-end overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground">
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

  const bodyInteraction = {
    className:
      'col-start-1 row-span-3 row-start-1 grid size-full grid-rows-subgrid cursor-pointer text-start',
    onClick: () => {
      setIsTitleTooltipOpen(false)
      onClick?.()
    },
    onPointerDown: () => {
      isPointerDown.current = true
    },
    onPointerUp: () => {
      isPointerDown.current = false
    },
    onPointerCancel: () => {
      isPointerDown.current = false
    },
    onFocus: () => {
      if (!isPointerDown.current) setIsTitleTooltipOpen(true)
    },
    onBlur: () => {
      isPointerDown.current = false
      setIsTitleTooltipOpen(false)
    },
  }

  return (
    <Tooltip
      open={isTitleOverflowing && isTitleTooltipOpen}
      onOpenChange={(open) => setIsTitleTooltipOpen(isTitleOverflowing && open)}
    >
      <div className="relative grid h-full grid-rows-[auto_auto_1fr] overflow-hidden rounded-xl border border-border bg-card transition-colors has-[[data-card-body]:hover]:bg-muted/40">
        {href ? (
          // aria-label を付けたリンクは中の文字が読み上げられないため、補足情報（最終更新日時）は説明として伝える
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={title}
            aria-describedby={detail ? detailId : undefined}
            data-card-body
            {...bodyInteraction}
          >
            {content}
          </a>
        ) : onClick ? (
          <button type="button" data-card-body {...bodyInteraction}>
            {content}
          </button>
        ) : (
          <div
            data-card-body
            className="col-start-1 row-span-3 row-start-1 grid size-full grid-rows-subgrid text-start"
          >
            {content}
          </div>
        )}
        {notice && (
          <div className="z-10 col-start-1 row-start-2 mt-1 ms-4 self-start justify-self-start text-xs">
            <Tooltip open={isNoticeOpen} onOpenChange={setIsNoticeOpen}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={t('material_warning_aria')}
                  className="-m-1 flex rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground max-lg:-ms-3 max-lg:mt-0 max-lg:items-start max-lg:justify-start max-lg:px-3 max-lg:py-0 tap-target"
                  onClick={(event) => {
                    event.preventDefault()
                    setIsNoticeOpen(true)
                  }}
                >
                  <span className="flex h-lh items-center">
                    <AlertCircle className="size-4" aria-hidden="true" />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{notice}</TooltipContent>
            </Tooltip>
          </div>
        )}
        {actions && <div className="absolute top-3 end-3">{actions}</div>}
      </div>
      {isTitleOverflowing && (
        <TooltipContent side="top" className="whitespace-normal [overflow-wrap:anywhere]">
          {title}
        </TooltipContent>
      )}
    </Tooltip>
  )
}
