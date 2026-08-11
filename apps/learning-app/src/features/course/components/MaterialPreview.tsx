import { MaterialPreviewViewer } from '@quri/material-viewer'
import { useApi } from '@/lib/api-context'
import { useThemeStore } from '@/stores/themeStore'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { t } from '@/i18n/messages'

export type MaterialPreviewProps = {
  materialId: string
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
}

/**
 * materialId から教材詳細を取得し、MaterialPreviewViewer を表示する。
 * useSuspenseQuery を使うため、親で Suspense で囲むこと。
 */
export function MaterialPreview({ materialId, initialPage }: MaterialPreviewProps) {
  const $api = useApi()
  const theme = useThemeStore((s) => s.theme)
  // モバイル（< 1024px）ではタッチでページ送りできるようタップ領域を有効化する
  const isDesktop = useIsDesktop()
  const { data: material } = $api.useSuspenseQuery(
    'get',
    '/v1/materials/{material_id}',
    { params: { path: { material_id: materialId } } },
    { staleTime: 3 * 60 * 1000 }
  )

  const contentUrl = material?.content_url ?? null

  // ChatPage の ContentPreviewDialog (max-h-[85vh]) 内で描画する。大画面では 60vh、小画面では
  // ダイアログ chrome の最大ケース (~12rem: header + 引用抜粋フッター + padding + gap) を
  // 差し引いた値を使い、ContentPreviewDialog の overflow-y-auto と衝突しないよう上限を絞る
  // （フッターは actions 指定時のみ描画されるが、高さは最大ケース基準で固定確保する）。
  const previewHeightClass = 'h-[min(60vh,calc(85vh-12rem))]'

  if (!contentUrl) {
    return (
      <div className={`flex items-center justify-center ${previewHeightClass}`}>
        <p className="text-sm text-muted-foreground">{t('material_unavailable_content')}</p>
      </div>
    )
  }

  return (
    <MaterialPreviewViewer
      url={contentUrl}
      revisedAt={material?.revised_at}
      initialPage={initialPage}
      theme={theme}
      className={previewHeightClass}
      tapNavigation={!isDesktop}
    />
  )
}
