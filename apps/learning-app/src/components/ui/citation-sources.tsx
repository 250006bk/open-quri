import * as React from 'react'
import { FileText, ChevronDown } from 'lucide-react'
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
  /** ページ番号（任意） */
  pageNumber?: number
}

/**
 * 引用元の折りたたみ付きリスト。
 * AI SDK Elements の Sources パターンを踏襲し、トリガーで件数を表示、
 * 展開すると各引用元をクリック可能なカードとして表示する。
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
  /** 引用元カードクリック時のコールバック */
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
              <CitationSourceCard key={i} {...source} onClick={() => onSourceClick?.(source)} />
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
 * 引用元1件のカード。クリックでプレビューモーダルを開く。
 */
function CitationSourceCard({
  title,
  pageNumber,
  onClick,
}: Omit<CitationSourceItem, 'materialId' | 'excerpt'> & { onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-slot="citation-source-card"
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-secondary/80"
    >
      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{title}</span>
      {pageNumber != null && (
        <span className="shrink-0 text-xs text-foreground/60">p.{pageNumber}</span>
      )}
    </button>
  )
}

export { CitationSources, CitationSourcesTrigger, CitationSourceCard }
