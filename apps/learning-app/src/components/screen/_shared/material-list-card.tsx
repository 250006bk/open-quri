import type { ReactNode } from 'react'
import { ExternalLink, FileText } from 'lucide-react'
import { ContentCard } from './content-card'
import { MaterialCard } from './material-card'
import type { MaterialCardProps } from './material-card'

export type MaterialListCardProps = MaterialCardProps & {
  /**
   * 新レイアウト（`MaterialCard` + 3 列グリッド）で表示するか。
   * 表示確認が済むまでは旧レイアウト（`ContentCard` + 2 列グリッド）を既定にする。
   */
  materialCardLayout: boolean
}

/** 教材一覧のグリッド。列数でカード幅が決まるため、`MaterialListCard` の切替と同じ値で揃える */
export function MaterialGrid({
  materialCardLayout,
  children,
}: {
  materialCardLayout: boolean
  children: ReactNode
}) {
  return (
    <div className={materialCardLayout ? 'grid gap-3 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-2'}>
      {children}
    </div>
  )
}

/** 教材一覧の 1 枚分。旧カードは表紙を持たないため thumbnailUrl 等は新レイアウトでのみ使う */
export function MaterialListCard({ materialCardLayout, ...card }: MaterialListCardProps) {
  if (materialCardLayout) return <MaterialCard {...card} />

  return (
    <ContentCard
      icon={
        card.documentType === 'link' ? (
          <ExternalLink className="size-4" />
        ) : (
          <FileText className="size-4" />
        )
      }
      label={card.title}
      description={card.description}
      notice={card.notice}
      actions={card.actions}
      onClick={card.onClick}
    />
  )
}
