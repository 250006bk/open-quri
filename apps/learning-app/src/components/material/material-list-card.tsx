import type { ReactNode } from 'react'
import { Ban, ExternalLink, FileText } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import { formatRevisedAt } from '@/lib/date'
import { useLocaleStore } from '@/stores/localeStore'
import { ContentCard } from './content-card'
import { MaterialCard } from './material-card'
import type { MaterialCardProps } from './material-card'

export type MaterialListCardProps = MaterialCardProps & {
  /** 新レイアウト（`MaterialCard` + 3 列）で表示するか。表示確認が済むまでは旧レイアウトを既定にする */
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
    <div
      className={
        // group 名は MaterialCard のメタ情報行が、一覧内に日時の行があるかを :has() で調べるために使う
        materialCardLayout
          ? 'group/material-grid grid grid-cols-1 gap-3 sm:grid-cols-3'
          : 'grid gap-3 sm:grid-cols-2'
      }
    >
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
      detail={card.detail}
      notice={card.notice}
      actions={card.actions}
      onClick={card.onClick}
    />
  )
}

export type MaterialListItemProps = {
  material: Pick<
    MaterialCardProps,
    'title' | 'documentType' | 'fileType' | 'thumbnailUrl' | 'description'
  > & {
    /** HTTP(S) の LinkDocument のときだけ設定される。それ以外の link は開けない */
    externalUrl: string | null
    /** インデックス処理が skipped の教材には、チャット参照対象外の注記を出す */
    isIndexingSkipped: boolean
    /** 受講生に表示する改訂日時 (ISO 8601)。表示設定がオンの教材だけ設定する */
    displayedRevisedAt?: string
  }
  materialCardLayout: boolean
  /** ファイル教材のカード右端に置く操作要素（ダウンロードボタン等） */
  actions?: ReactNode
  /** ファイル教材のクリック */
  onMaterialClick?: () => void
  /** 開ける外部リンク教材のクリック */
  onLinkClick?: () => void
  onThumbnailError?: () => void
}

/** 教材一覧の 1 件分。ファイル / 開ける外部リンク / 開けない外部リンクで操作の扱いを分ける */
export function MaterialListItem({
  material,
  materialCardLayout,
  actions,
  onMaterialClick,
  onLinkClick,
  onThumbnailError,
}: MaterialListItemProps) {
  const t = useTranslation()
  const locale = useLocaleStore((s) => s.locale)
  const notice = material.isIndexingSkipped ? (
    <>
      {!materialCardLayout && <Ban className="size-3 shrink-0" aria-hidden="true" />}
      <span>{t('material_chat_unsupported_notice')}</span>
    </>
  ) : undefined
  const detail = material.displayedRevisedAt ? (
    <time dateTime={material.displayedRevisedAt}>
      {t('material_revised_at', {
        // 日付と時刻の間で折り返さず、ラベルと日時の間で折り返すため通常の空白を NBSP にする
        datetime: formatRevisedAt(material.displayedRevisedAt, locale).replaceAll(' ', '\u00A0'),
      })}
    </time>
  ) : undefined
  const card = {
    materialCardLayout,
    title: material.title,
    documentType: material.documentType,
    fileType: material.fileType,
    thumbnailUrl: material.thumbnailUrl,
    notice,
    detail,
  }

  if (material.documentType !== 'link') {
    return (
      <MaterialListCard
        {...card}
        description={material.description}
        actions={actions}
        onClick={onMaterialClick}
        onThumbnailError={onThumbnailError}
      />
    )
  }

  if (material.externalUrl == null) {
    return (
      <div className="cursor-not-allowed">
        <MaterialListCard {...card} description={t('common_unavailable')} />
      </div>
    )
  }

  if (materialCardLayout) {
    return (
      <MaterialListCard
        {...card}
        href={material.externalUrl}
        onClick={onLinkClick}
        description={material.description}
      />
    )
  }

  return (
    <a
      href={material.externalUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block"
      aria-label={material.title}
      onClick={onLinkClick}
    >
      <MaterialListCard {...card} description={material.description} />
    </a>
  )
}
