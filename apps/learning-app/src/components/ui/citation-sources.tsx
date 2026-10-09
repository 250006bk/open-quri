import * as React from 'react'
import { FileText, ExternalLink, ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'

/** 引用元1件のデータ */
export interface CitationSourceItem {
  /** 引用元タイトル（教材名など） */
  title: string
  /** 引用テキスト抜粋 */
  excerpt: string
  /** 引用元の教材 ID（プレビュー表示用） */
  materialId: string
  /**
   * ドキュメント種別。
   * - `'file'`: アップロードファイル（PDF, Notebook 等）→ in-app ContentPreviewDialog を開く
   * - `'link'`: 外部URL（Notion 等）→ 別タブで externalUrl を開く
   * - 未指定（旧型式）: `'file'` と同等に扱う
   */
  documentType?: 'file' | 'link'
  /**
   * LinkDocument の外部 URL。
   * - `documentType === 'link'` のときは API 仕様（AC4）により必ず HTTP(S) URL が入る
   * - `documentType === 'file'` または未指定のときは null
   */
  externalUrl?: string | null
  /** ページ番号（任意）。revision 内の位置で、別の言語版の同じ番号へは対応づけない */
  pageNumber?: number
  /**
   * 引用元の言語版（document）の ID。回答が実際に参照した版を指し、表示言語では選び直さない。
   * 固定先を特定できない旧引用は null（利用不可）、言語版を返さない旧サーバーでは undefined。
   */
  documentId?: string | null
  /** 引用元の言語版の言語コード。documentId が null / 未指定のときは null / 未指定。 */
  documentLocale?: string | null
  /** 引用元の revision の ID。当時の revision を特定できない場合は null（現在の revision で補わない）。 */
  revisionId?: string | null
}

/**
 * 引用元の折りたたみ付きリスト。
 * AI SDK Elements の Sources パターンを踏襲し、トリガーで件数を表示、
 * 展開すると各引用元をクリック可能なカードとして表示する。
 *
 * LinkDocument（`documentType === 'link'` かつ `externalUrl` が非 null）は
 * `<a target="_blank" rel="noopener noreferrer">` で描画し `onSourceClick` は呼ばない。
 * FileDocument（`documentType === 'file'` または未指定）は `<button>` で描画し
 * クリックで `onSourceClick` を呼ぶ。
 *
 * @summary アシスタント回答に添付された引用元リストを表示する
 */
function CitationSources({
  sources,
  onSourceClick,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  /** 引用元リスト */
  sources: CitationSourceItem[]
  /** FileDocument 引用元カードクリック時のコールバック */
  onSourceClick?: (source: CitationSourceItem) => void
}) {
  if (sources.length === 0) return null

  return (
    <Collapsible>
      <div data-slot="citation-sources" className={cn('mt-3', className)} {...props}>
        <CitationSourcesTrigger count={sources.length} />
        <CollapsibleContent>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sources.map((source, i) => (
              <CitationSourceCard key={i} {...source} onFileClick={() => onSourceClick?.(source)} />
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

/**
 * 引用元件数を表示するトリガーボタン。
 * クリックで引用元リストを展開/折りたたみする。
 */
function CitationSourcesTrigger({ count }: { count: number }) {
  return (
    <CollapsibleTrigger className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1 text-xs text-foreground/70">
      <span>{t('citation_sources_count', { count })}</span>
      <ChevronDown className="size-3 transition-transform group-data-[state=open]:rotate-180" />
    </CollapsibleTrigger>
  )
}

/**
 * 引用元1件のカード。
 * - LinkDocument（`documentType === 'link'`）: `<a href={externalUrl} target="_blank" rel="noopener noreferrer">`
 *   で描画。アイコンは `ExternalLink`。AC4 より `externalUrl` は必ず HTTP(S) URL が入る前提。
 * - FileDocument（`documentType === 'file'` または未指定）: `<button>` で描画し `onFileClick` を呼ぶ。
 *   アイコンは `FileText`。
 */
function CitationSourceCard({
  title,
  pageNumber,
  documentType,
  externalUrl,
  onFileClick,
}: Omit<CitationSourceItem, 'materialId' | 'excerpt'> & { onFileClick?: () => void }) {
  const isLink = documentType === 'link'

  const cardClassName =
    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-secondary/80'

  const content = (
    <>
      {isLink ? (
        <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      ) : (
        <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="truncate">{title}</span>
      {pageNumber != null && (
        <span className="shrink-0 text-xs text-foreground/60">p.{pageNumber}</span>
      )}
    </>
  )

  if (isLink && externalUrl != null) {
    return (
      <a
        href={externalUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-slot="citation-source-card"
        className={cardClassName}
      >
        {content}
      </a>
    )
  }

  return (
    <button
      type="button"
      onClick={onFileClick}
      data-slot="citation-source-card"
      className={cardClassName}
    >
      {content}
    </button>
  )
}

export { CitationSources, CitationSourcesTrigger, CitationSourceCard }
