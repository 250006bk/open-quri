import { MaterialPreviewViewer } from '@quri/material-viewer'
import { useApi } from '@/lib/api-context'
import { selectedMaterialDocument } from '@/lib/material-document'
import { useThemeStore } from '@/stores/themeStore'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { useTranslation } from '@/i18n/messages'

export type MaterialPreviewProps = {
  materialId: string
  /** 引用・添付参照が記録した版で、言語設定では選び直さない。null は利用不可を表示し、未指定（旧サーバー）は通常閲覧で解決する */
  documentId?: string | null
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
}

// ContentPreviewDialog (max-h-[85vh]) の overflow-y-auto と衝突しないよう、chrome の最大ケース ~12rem を引く
const PREVIEW_HEIGHT_CLASS = 'h-[min(60vh,calc(85vh-12rem))]'

type PreviewBodyProps = {
  contentUrl: string | null
  revisedAt: string | undefined
  initialPage?: number
  /** content_url が無いときの案内 */
  unavailableMessage?: string
}

function PreviewBody({ contentUrl, revisedAt, initialPage, unavailableMessage }: PreviewBodyProps) {
  const t = useTranslation()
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
  documentId,
  initialPage,
}: {
  documentId: string
  initialPage?: number
}) {
  const $api = useApi()
  const { data: document } = $api.useSuspenseQuery(
    'get',
    '/v1/documents/{document_id}',
    { params: { path: { document_id: documentId } } },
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

/** 親で Suspense と、削除済み・アクセス範囲外の 404 を利用不可として扱う ErrorBoundary で囲むこと */
export function MaterialPreview({ materialId, documentId, initialPage }: MaterialPreviewProps) {
  const t = useTranslation()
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
  return <PinnedDocumentPreview documentId={documentId} initialPage={initialPage} />
}
