import { MaterialPreviewViewer } from '@quri/material-viewer'
import { useApi } from '@/lib/api-context'
import { useThemeStore } from '@/stores/themeStore'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { t } from '@/i18n/messages'
import { trackEvent } from '@/lib/analytics'
import { useFireOnce } from '@/lib/useFireOnce'

export type MaterialPreviewScreenName = 'course_detail' | 'lecture_detail'

export type MaterialPreviewProps = {
  materialId: string
  /** 初期表示ページ（PDF の場合にページジャンプする） */
  initialPage?: number
  /**
   * プレビューが表示されている画面の論理名。
   * 指定した場合は `material_preview` イベントを送信する。
   * 省略した場合はイベントを送信しない（ChatPage 経由など追跡不要な経路）。
   */
  screenName?: MaterialPreviewScreenName
}

/**
 * materialId から教材詳細を取得し、MaterialPreviewViewer を表示する。
 * useSuspenseQuery を使うため、親で Suspense で囲むこと。
 *
 * `screenName` を指定すると内部ビューア表示時に `material_view` イベントを送信する。
 */
export function MaterialPreview({ materialId, initialPage, screenName }: MaterialPreviewProps) {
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

  // material_preview イベント送信
  // resetKey に material.id を渡し、materialId prop が切り替わって同一
  // MaterialPreview instance が再利用された場合でも各教材で 1 回送信する。
  // course_slug が null の教材は spec 上 event 必須フィールドを満たせないので送信スキップ
  const canTrackPreview = !!screenName && !!material?.content_url && !!material?.course_slug
  useFireOnce(
    canTrackPreview,
    () => {
      if (!screenName || !material || !material.course_slug) return
      trackEvent('material_preview', {
        screen_name: screenName,
        material_id: material.id,
        material_title: material.title,
        course_slug: material.course_slug,
        ...(material.lecture_slug ? { lecture_slug: material.lecture_slug } : {}),
        document_type: 'file',
      })
    },
    material?.id
  )

  const contentUrl = material?.content_url ?? null

  // 3 経路 (CoursePage / LecturePage / ChatPage) はいずれも ContentPreviewDialog (max-h-[85vh]) の
  // 中でこのコンポーネントを描画する。大画面では 60vh、小画面ではダイアログ chrome
  // (~12rem: header + footer + padding + gap) を差し引いた値を使い、ContentPreviewDialog の
  // overflow-y-auto と衝突しないよう上限を絞る。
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
