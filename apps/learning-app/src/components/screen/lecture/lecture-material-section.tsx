import { BadgeCheck, Ban, Download } from 'lucide-react'
import type { MaterialDownloadState, MaterialDownloadErrorReason } from '@/features/course'
import { t } from '@/i18n/messages'
import { ContentCard } from '../_shared/content-card'
import type { MaterialFileType } from '../_shared/material-card'
import { MaterialGrid, MaterialListCard } from '../_shared/material-list-card'
import { MaterialDownloadButton } from '../_shared/material-download-button'

export type MaterialItem = {
  id: string
  title: string
  documentType: 'file' | 'link'
  fileType: MaterialFileType
  thumbnailUrl: string | null
  /** 補助テキスト（例: 'PDF · 42ページ', '外部リンク'） */
  description?: string
  /**
   * LinkDocument の外部 URL。HTTP(S) リンクのときに設定される。
   * 非 HTTP(S) の LinkDocument の場合は null（クリック不可として表示）。
   * FileDocument の場合も null。
   */
  externalUrl: string | null
  /**
   * インデックス処理が skipped かどうか。true の場合、受講生に
   * 「この資料に対する質問は現在サポートされていません」の補助テキストを表示する。
   */
  isIndexingSkipped: boolean
  /** 配布を許可するか（外部リンク教材にも立ちうる） */
  downloadable: boolean
}

export type LectureMaterialSectionProps = {
  /** 教材一覧 */
  materials: MaterialItem[]
  /** 教材クリック時のコールバック（プレビューを開く） */
  onMaterialClick?: (material: MaterialItem) => void
  /** 外部リンク教材クリック時のコールバック（external_url が設定されている link 教材のみ） */
  onLinkMaterialClick?: (material: MaterialItem) => void
  onThumbnailError?: () => void
  /** 教材一覧を新レイアウト（MaterialCard + 3 列）で表示するか。既定は旧レイアウト */
  materialCardLayout?: boolean
  /** 教材 ID ごとのダウンロード進行状態。未設定の教材は idle 扱い */
  downloadStates?: Record<string, MaterialDownloadState>
  /** 失敗した教材 ID → 理由。error 状態のボタンのホバー表示に使う */
  downloadErrorReasons?: Record<string, MaterialDownloadErrorReason>
  /** ダウンロード開始時のコールバック。カードのボタンは 1 件、一括ボタンは全件を渡す */
  onDownloadMaterials?: (materials: MaterialItem[]) => void
  /**
   * 一括ダウンロードを提供できる環境か（既定は `true`）。`false` のとき一括ボタンだけを
   * 出さず、カードごとのダウンロードは残す。判定の理由は `lib/bulkDownloadSupport` を参照。
   */
  supportsBulkDownload?: boolean
  /** 理解度チェックの「準備中」カードを教材と同じグリッドに並べるか */
  showQuizUnavailableCard?: boolean
}

/**
 * 講義画面の教材カード領域。
 * Presentational component: props で受け取った状態を描画するだけ。
 */
export function LectureMaterialSection({
  materials,
  onMaterialClick,
  onLinkMaterialClick,
  onThumbnailError,
  materialCardLayout = false,
  downloadStates = {},
  downloadErrorReasons = {},
  onDownloadMaterials,
  supportsBulkDownload = true,
  showQuizUnavailableCard = false,
}: LectureMaterialSectionProps) {
  // downloadable は外部リンク教材にも立つため、実体のあるファイル教材だけに絞る
  const downloadableMaterials = materials.filter((m) => m.downloadable && m.documentType === 'file')
  const canDownload = onDownloadMaterials != null && downloadableMaterials.length > 0
  // 1 件だけならカード単体のボタンと変わらないので一括は出さない
  const showDownloadAll = canDownload && supportsBulkDownload && downloadableMaterials.length >= 2

  if (materials.length === 0 && !showQuizUnavailableCard) return null

  return (
    <div className="space-y-3">
      {showDownloadAll && (
        <div className="flex justify-end">
          {/* 実行中の再押下は待ち行列側の重複除外で no-op になるため、disabled は不要 */}
          <button
            type="button"
            onClick={() => onDownloadMaterials?.(downloadableMaterials)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {t('lecture_materials_download_all')}
          </button>
        </div>
      )}

      <MaterialGrid materialCardLayout={materialCardLayout}>
        {materials.map((material) => {
          const notice = material.isIndexingSkipped ? (
            <>
              <Ban className="size-3 shrink-0" aria-hidden="true" />
              <span>{t('material_chat_unsupported_notice')}</span>
            </>
          ) : undefined
          const isLink = material.documentType === 'link'
          const actions =
            canDownload && material.downloadable ? (
              <MaterialDownloadButton
                state={downloadStates[material.id] ?? 'idle'}
                errorReason={downloadErrorReasons[material.id]}
                onDownload={() => onDownloadMaterials?.([material])}
              />
            ) : undefined

          return isLink && material.externalUrl != null ? (
            <a
              key={material.id}
              href={material.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
              aria-label={material.title}
              onClick={() => onLinkMaterialClick?.(material)}
            >
              <MaterialListCard
                materialCardLayout={materialCardLayout}
                title={material.title}
                documentType={material.documentType}
                fileType={material.fileType}
                thumbnailUrl={material.thumbnailUrl}
                description={material.description}
                notice={notice}
              />
            </a>
          ) : isLink ? (
            <div key={material.id} className="cursor-not-allowed">
              <MaterialListCard
                materialCardLayout={materialCardLayout}
                title={material.title}
                documentType={material.documentType}
                fileType={material.fileType}
                thumbnailUrl={material.thumbnailUrl}
                description={t('common_unavailable')}
                notice={notice}
              />
            </div>
          ) : (
            <MaterialListCard
              materialCardLayout={materialCardLayout}
              key={material.id}
              title={material.title}
              documentType={material.documentType}
              fileType={material.fileType}
              thumbnailUrl={material.thumbnailUrl}
              description={material.description}
              notice={notice}
              actions={actions}
              onClick={onMaterialClick ? () => onMaterialClick(material) : undefined}
              onThumbnailError={onThumbnailError}
            />
          )
        })}
        {showQuizUnavailableCard && (
          <ContentCard
            icon={<BadgeCheck className="size-4" />}
            label={t('lecture_quiz_unavailable_label')}
            description={t('lecture_quiz_unavailable_description')}
          />
        )}
      </MaterialGrid>
    </div>
  )
}
