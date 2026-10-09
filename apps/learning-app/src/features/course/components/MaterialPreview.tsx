import { MaterialPreviewViewer } from '@quri/material-viewer'
import { useApi } from '@/lib/api-context'
import { selectedMaterialDocument } from '@/lib/material-document'
import { useThemeStore } from '@/stores/themeStore'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { t } from '@/i18n/messages'

export type MaterialPreviewProps = {
  materialId: string
  /**
   * 開く言語版（document）の ID。引用・添付参照が記録した版を指し、言語設定による解決や
   * フォールバックをしない。
   * - 文字列: その版だけを開く（削除済み・アクセス範囲外なら取得が失敗する）
   * - `null`: 固定先を特定できない旧引用。問い合わせずに利用不可を表示する
   * - 未指定: 言語版を返さない旧サーバーの引用。従来どおり通常閲覧の解決に任せる
   */
  documentId?: string | null
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
}

// ChatPage の ContentPreviewDialog (max-h-[85vh]) 内で描画する。大画面では 60vh、小画面では
// ダイアログ chrome の最大ケース (~12rem: header + 引用抜粋フッター + padding + gap) を
// 差し引いた値を使い、ContentPreviewDialog の overflow-y-auto と衝突しないよう上限を絞る
// （フッターは actions 指定時のみ描画されるが、高さは最大ケース基準で固定確保する）。
const PREVIEW_HEIGHT_CLASS = 'h-[min(60vh,calc(85vh-12rem))]'

type PreviewBodyProps = {
  contentUrl: string | null
  revisedAt: string | undefined
  initialPage?: number
  /** content_url が無いときの案内 */
  unavailableMessage?: string
}

function PreviewBody({ contentUrl, revisedAt, initialPage, unavailableMessage }: PreviewBodyProps) {
  const theme = useThemeStore((s) => s.theme)
  // モバイル（< 1024px）ではタッチでページ送りできるようタップ領域を有効化する
  const isDesktop = useIsDesktop()

  if (!contentUrl) {
    return (
      <div className={`flex items-center justify-center ${PREVIEW_HEIGHT_CLASS}`}>
        <p className="text-sm text-muted-foreground">
          {unavailableMessage ?? t('material_unavailable_content')}
        </p>
      </div>
    )
  }

  return (
    <MaterialPreviewViewer
      url={contentUrl}
      revisedAt={revisedAt}
      initialPage={initialPage}
      theme={theme}
      className={PREVIEW_HEIGHT_CLASS}
      tapNavigation={!isDesktop}
    />
  )
}

function ResolvedMaterialPreview({
  materialId,
  initialPage,
}: Pick<MaterialPreviewProps, 'materialId' | 'initialPage'>) {
  const $api = useApi()
  const { data: material } = $api.useSuspenseQuery(
    'get',
    '/v1/materials/{material_id}',
    { params: { path: { material_id: materialId } } },
    { staleTime: 3 * 60 * 1000 }
  )

  return (
    <PreviewBody
      contentUrl={material?.content_url ?? null}
      revisedAt={material ? selectedMaterialDocument(material).revisedAt : undefined}
      initialPage={initialPage}
    />
  )
}

function PinnedDocumentPreview({
  materialId,
  documentId,
  initialPage,
}: {
  materialId: string
  documentId: string
  initialPage?: number
}) {
  const $api = useApi()
  const { data: document } = $api.useSuspenseQuery(
    'get',
    '/v1/materials/{material_id}/documents/{document_id}',
    { params: { path: { material_id: materialId, document_id: documentId } } },
    { staleTime: 3 * 60 * 1000 }
  )

  return (
    <PreviewBody
      contentUrl={document?.content_url ?? null}
      revisedAt={document?.revised_at}
      initialPage={initialPage}
    />
  )
}

/**
 * 教材（または引用が固定した言語版）を取得し、MaterialPreviewViewer を表示する。
 * useSuspenseQuery を使うため、親で Suspense で囲むこと。言語版が削除済み・アクセス範囲外の
 * ときは取得が 404 で失敗するので、親の ErrorBoundary で利用不可として扱う。
 */
export function MaterialPreview({ materialId, documentId, initialPage }: MaterialPreviewProps) {
  if (documentId === null) {
    return (
      <PreviewBody
        contentUrl={null}
        revisedAt={undefined}
        unavailableMessage={t('material_document_unavailable')}
      />
    )
  }
  if (documentId === undefined) {
    return <ResolvedMaterialPreview materialId={materialId} initialPage={initialPage} />
  }
  return (
    <PinnedDocumentPreview
      materialId={materialId}
      documentId={documentId}
      initialPage={initialPage}
    />
  )
}
