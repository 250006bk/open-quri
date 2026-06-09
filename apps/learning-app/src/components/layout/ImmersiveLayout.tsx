import { type ReactNode, useState, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'
import { X, PanelRight } from 'lucide-react'
import { OverlayPanel } from '@/components/ui/overlay-panel'
import { useIsDesktop } from '@/lib/useMediaQuery'

interface ImmersiveLayoutProps {
  /** コンテンツ上に表示するタイトル */
  title?: ReactNode
  /** 閉じるボタン押下時のコールバック */
  onClose: () => void
  /** アクション領域（ページ送り・ダウンロード等） */
  headerActions?: ReactNode
  /** メインコンテンツ領域 */
  children: ReactNode
  /** 右パネルのコンテンツ（チャット等） */
  sidePanel?: ReactNode
  /** 右パネルの開閉状態 */
  sidePanelOpen?: boolean
  /** 右パネル開閉トグル */
  onToggleSidePanel?: () => void
}

/**
 * 没入レイアウト。
 * ヘッダーバーなし。コンテンツが全面を占め、操作UIはフローティングで重ねる。
 * コンテンツクリックで操作UIの表示/非表示をトグル。
 * 閉じるボタンは常時表示。
 */
export function ImmersiveLayout({
  title,
  onClose,
  headerActions,
  children,
  sidePanel,
  sidePanelOpen = false,
  onToggleSidePanel,
}: ImmersiveLayoutProps) {
  const [controlsVisible, setControlsVisible] = useState(true)
  // <lg では右パネルを Radix overlay（モーダル）として描画する。lg+ では下のインライン版を使う。
  const isDesktop = useIsDesktop()

  // Escキーで全画面モードを閉じる（子コンポーネントが先に処理済みならスキップ）
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleContentClick = useCallback(() => {
    setControlsVisible((prev) => !prev)
  }, [])

  return (
    <div className="flex h-dvh bg-background">
      {/* メインコンテンツ */}
      <div className="relative flex-1 overflow-hidden">
        <main className="h-full overflow-y-auto" onClick={handleContentClick}>
          {children}
        </main>

        {/* フローティング操作UI（top は基準 0.75rem を保ちつつ、ノッチ分まで拡張） */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {/* 左: 閉じる（常時表示） + タイトル（トグル） */}
          <div className="pointer-events-auto flex min-w-0 items-center gap-2">
            <button
              onClick={onClose}
              className="inline-flex shrink-0 rounded-full border border-border glass p-2 text-secondary-foreground hover:text-foreground transition-colors tap-target"
              aria-label={t('common_close')}
            >
              <X className="size-4" />
            </button>
            {title && (
              <div
                className={cn(
                  'min-w-0 truncate py-1.5 text-xs text-muted-foreground transition-opacity duration-300',
                  controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
                )}
              >
                {title}
              </div>
            )}
          </div>

          {/* 右: アクション + パネルトグル（トグル） */}
          <div
            className={cn(
              'pointer-events-auto flex items-center transition-opacity duration-300',
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
            )}
          >
            {(headerActions || (sidePanel && onToggleSidePanel && !sidePanelOpen)) && (
              <span className="inline-flex items-center rounded-full border border-border glass px-1">
                {headerActions}
                {sidePanel && onToggleSidePanel && !sidePanelOpen && (
                  <button
                    onClick={onToggleSidePanel}
                    className="p-2 text-secondary-foreground hover:text-foreground transition-colors tap-target"
                    aria-label={t('nav_panel_open')}
                  >
                    <PanelRight className="size-4" />
                  </button>
                )}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 右パネル: lg+ インライン */}
      {sidePanel && sidePanelOpen && (
        <div className="hidden w-96 shrink-0 flex-col border-l border-border bg-background lg:flex">
          {sidePanel}
        </div>
      )}

      {/* 右パネル: <lg オーバーレイ（Radix で scroll lock / focus trap / aria-modal を満たす） */}
      {sidePanel && !isDesktop && (
        <OverlayPanel
          open={sidePanelOpen}
          onOpenChange={(open) => {
            if (!open) onToggleSidePanel?.()
          }}
          side="right"
          ariaLabel={t('nav_side_panel')}
          className="w-[360px]"
        >
          {sidePanel}
        </OverlayPanel>
      )}
    </div>
  )
}
