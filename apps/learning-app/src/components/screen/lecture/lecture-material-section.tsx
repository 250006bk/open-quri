import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Check, Download, Loader2 } from 'lucide-react'
import { Button } from '@quri/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type {
  ArchiveDownloadState,
  MaterialDownloadState,
  MaterialDownloadErrorReason,
} from '@/features/course'
import { useTranslation } from '@/i18n/messages'
import { ContentCard } from '@/components/material/content-card'
import type { MaterialFileType } from '@/components/material/material-card'
import { MaterialGrid, MaterialListItem } from '@/components/material/material-list-card'
import { MaterialDownloadButton } from '@/components/material/material-download-button'

export type MaterialItem = {
  id: string
  /** 一覧に表示しているドキュメントの ID。ドキュメントを返さない旧サーバーでは null */
  documentId?: string | null
  title: string
  documentType: 'file' | 'link'
  fileType: MaterialFileType
  thumbnailUrl: string | null
  /** 補助テキスト（例: 'PDF · 42ページ', '外部リンク'） */
  description?: string
  /** HTTP(S) の LinkDocument の外部 URL。非 HTTP(S) のリンク（クリック不可）と FileDocument は null */
  externalUrl: string | null
  /** インデックス処理が skipped か。true なら質問に対応していない旨の補助テキストを出す */
  isIndexingSkipped: boolean
  /** 受講生に表示する改訂日時 (ISO 8601)。表示設定がオンの教材だけ設定する */
  displayedRevisedAt?: string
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
  /** 個別ダウンロードで失敗した教材 ID → 理由。error 状態のボタンのホバー表示に使う */
  downloadErrorReasons?: Record<string, MaterialDownloadErrorReason>
  /** 一括処理の待機状態と結果。保存開始後の転送完了は含まない */
  archiveDownload?: ArchiveDownloadState | null
  /** 個別ダウンロード開始時のコールバック。押されたカードの教材1件を配列で渡す */
  onDownloadMaterials?: (materials: MaterialItem[]) => void
  /** 一括ダウンロード時のコールバック。ダウンロード可能なファイル教材全件を渡す */
  onDownloadAllMaterials?: (materials: MaterialItem[]) => void
  /** 理解度チェックの「準備中」カードを教材と同じグリッドに並べるか */
  showQuizUnavailableCard?: boolean
}

/** 教材・ダウンロード状態は props で受け取り、一括結果の表示・開閉だけを内部で管理する */
export function LectureMaterialSection({
  materials,
  onMaterialClick,
  onLinkMaterialClick,
  onThumbnailError,
  materialCardLayout = false,
  downloadStates = {},
  downloadErrorReasons = {},
  archiveDownload,
  onDownloadMaterials,
  onDownloadAllMaterials,
  showQuizUnavailableCard = false,
}: LectureMaterialSectionProps) {
  const t = useTranslation()
  // downloadable は外部リンク教材にも立つため、実体のあるファイル教材だけに絞る
  const downloadableMaterials = materials.filter((m) => m.downloadable && m.documentType === 'file')
  const canDownload = onDownloadMaterials != null && downloadableMaterials.length > 0
  // 1 件だけならカード単体のボタンと変わらないので一括は出さない
  const showDownloadAll = onDownloadAllMaterials != null && downloadableMaterials.length >= 2
  const downloadAllRef = useRef<HTMLButtonElement>(null)
  // 閉じた結果は再描画で開き直さず、次の一括結果だけ通知する。
  const [dismissedArchive, setDismissedArchive] = useState<ArchiveDownloadState | null>(null)
  const preparingArchive =
    archiveDownload?.phase === 'downloading' || archiveDownload?.phase === 'creating_zip'
  const failedIds = new Set(
    archiveDownload && 'failedIds' in archiveDownload ? archiveDownload.failedIds : []
  )
  const failedMaterials = downloadableMaterials.filter((material) => failedIds.has(material.id))
  const archiveStarted =
    archiveDownload?.phase === 'started' &&
    failedIds.size === 0 &&
    archiveDownload !== dismissedArchive
  const archiveHasErrors = archiveDownload != null && !preparingArchive && failedIds.size > 0
  const archiveMessage =
    archiveDownload?.phase === 'error'
      ? t(
          archiveDownload.reason === 'too_large'
            ? 'lecture_materials_download_too_large'
            : archiveDownload.reason === 'archive'
              ? 'lecture_materials_download_archive_failed'
              : 'lecture_materials_download_all_failed'
        )
      : t('lecture_materials_download_partial')

  useEffect(() => {
    if (archiveDownload?.phase !== 'started' || archiveDownload.failedIds.length > 0) return
    // 開始表示を再実行ボタンにせず、個別保存と同じ5秒後に通常の操作へ戻す。
    const timer = setTimeout(() => setDismissedArchive(archiveDownload), 5000)
    return () => clearTimeout(timer)
  }, [archiveDownload])

  if (materials.length === 0 && !showQuizUnavailableCard) return null

  return (
    <div className="space-y-3">
      {showDownloadAll && (
        <div className="flex justify-end">
          <button
            ref={downloadAllRef}
            type="button"
            aria-busy={preparingArchive || undefined}
            onClick={
              preparingArchive || archiveStarted
                ? undefined
                : () => onDownloadAllMaterials(downloadableMaterials)
            }
            aria-disabled={preparingArchive || archiveStarted || undefined}
            className="flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline aria-disabled:cursor-not-allowed aria-disabled:no-underline"
          >
            {preparingArchive ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : archiveStarted ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Download className="size-3.5" aria-hidden="true" />
            )}
            {t(
              archiveStarted
                ? 'material_download_started'
                : archiveDownload?.phase === 'creating_zip'
                  ? 'lecture_materials_download_creating_zip'
                  : 'lecture_materials_download_all'
            )}
          </button>
        </div>
      )}

      <Dialog
        open={archiveHasErrors && archiveDownload !== dismissedArchive}
        onOpenChange={(open) => !open && setDismissedArchive(archiveDownload ?? null)}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[85svh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            // 非同期に開く通知にはDialogTriggerがないため、一括ボタンへ戻す。
            event.preventDefault()
            downloadAllRef.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {t(
                archiveDownload?.phase === 'started'
                  ? 'lecture_materials_download_partial_title'
                  : 'lecture_materials_download_error_title'
              )}
            </DialogTitle>
            <DialogDescription>{archiveMessage}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <p>{t('lecture_materials_download_failed_materials')}</p>
            <ul className="list-disc space-y-1 pl-5 break-words">
              {failedMaterials.map((material) => (
                <li key={material.id}>{material.title}</li>
              ))}
            </ul>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button>{t('common_close')}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MaterialGrid materialCardLayout={materialCardLayout}>
        {materials.map((material) => (
          <MaterialListItem
            key={material.id}
            material={material}
            materialCardLayout={materialCardLayout}
            actions={
              canDownload && material.downloadable ? (
                <MaterialDownloadButton
                  state={downloadStates[material.id] ?? 'idle'}
                  errorReason={downloadErrorReasons[material.id]}
                  includedInArchive={
                    preparingArchive && material.documentType === 'file' && material.downloadable
                  }
                  onDownload={() => onDownloadMaterials?.([material])}
                />
              ) : undefined
            }
            onMaterialClick={onMaterialClick ? () => onMaterialClick(material) : undefined}
            onLinkClick={() => onLinkMaterialClick?.(material)}
            onThumbnailError={onThumbnailError}
          />
        ))}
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
