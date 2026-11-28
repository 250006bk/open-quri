import { type ReactNode, useEffect, useRef } from 'react'
import { useDirection } from '@radix-ui/react-direction'
import { useTranslation } from '@/i18n/messages'
import { X, PanelRight } from 'lucide-react'
import { OverlayPanel } from '@/components/ui/overlay-panel'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@quri/ui/resizable'

interface ImmersiveLayoutProps {
  /** 閉じるボタン押下時のコールバック */
  onClose: () => void
  /** アクション領域（ページ送り・ダウンロード等）。パネルトグルと同じピル内に並ぶ */
  headerActions?: ReactNode
  /** ピルの外に置くアクション。ラベル付きボタン等、アイコン列のピルに同居させると見た目が崩れるものに使う */
  headerStandaloneActions?: ReactNode
  /** メインコンテンツ領域 */
  children: ReactNode
  /** 補助パネルのコンテンツ（チャット等） */
  sidePanel?: ReactNode
  /** 補助パネルの開閉状態 */
  sidePanelOpen?: boolean
  /** 補助パネル開閉トグル */
  onToggleSidePanel?: () => void
}

/** 没入レイアウト。ヘッダーバーを持たず、コンテンツが全面を占めて操作UIをフローティングで重ねる */
export function ImmersiveLayout({
  onClose,
  headerActions,
  headerStandaloneActions,
  children,
  sidePanel,
  sidePanelOpen = false,
  onToggleSidePanel,
}: ImmersiveLayoutProps) {
  const t = useTranslation()
  const direction = useDirection()
  const panelToggleRef = useRef<HTMLButtonElement>(null)
  // <lg では補助パネルを Radix overlay（モーダル）として描画する。lg+ では下のインライン版を使う。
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

  const mainContent = (
    <div className="relative flex size-full overflow-hidden">
      <main className="h-full w-full overflow-y-auto">{children}</main>

      {/* 外枠に pointer-events-none を付けると実機でヘッダーボタンがタップ不能になる回帰が 2 度起きたため付けない */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top),var(--shell-inset-top,0px))]">
        {/* 左: 閉じる（常時表示） */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
          <button
            onClick={onClose}
            className="inline-flex shrink-0 rounded-full border border-border glass p-2 text-secondary-foreground hover:text-foreground transition-colors tap-target"
            aria-label={t('common_close')}
          >
            <X className="size-4" />
          </button>
        </div>

        {/* アクション + パネルトグル（常時表示。縦スクロール型PDFでは操作中に消えると致命的なため） */}
        <div className="pointer-events-auto flex items-center gap-2">
          {headerStandaloneActions}
          {(headerActions || (sidePanel && onToggleSidePanel)) && (
            <span
              hidden={!headerActions && sidePanelOpen}
              className="inline-flex items-center rounded-full border border-border glass px-1.5"
            >
              {headerActions}
              {sidePanel && onToggleSidePanel && (
                <button
                  onClick={onToggleSidePanel}
                  ref={panelToggleRef}
                  hidden={sidePanelOpen}
                  className="p-2 text-secondary-foreground hover:text-foreground transition-colors tap-target"
                  aria-label={t('nav_panel_open')}
                >
                  <PanelRight className="size-4 rtl:-scale-x-100" />
                </button>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-dvh bg-background">
      {/* メイン側（react-pdf 等）の再マウントを避けるため、パネル開閉に関わらず Group とメインパネルは常にマウントしておく */}
      {isDesktop ? (
        <ResizablePanelGroup orientation="horizontal" dir={direction}>
          {/* react-resizable-panels v4 は数値の size 指定を px として解釈するため、％文字列で指定する */}
          <ResizablePanel id="main" minSize="50%">
            {mainContent}
          </ResizablePanel>
          {sidePanel && sidePanelOpen && (
            <>
              <ResizableHandle withHandle />
              <ResizablePanel id="side" defaultSize="28%" minSize="20%" maxSize="50%">
                <div className="flex h-full flex-col border-s border-border bg-background">
                  {sidePanel}
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      ) : (
        mainContent
      )}

      {/* 補助パネル: <lg オーバーレイ（Radix で scroll lock / focus trap / aria-modal を満たす） */}
      {sidePanel && !isDesktop && (
        <OverlayPanel
          open={sidePanelOpen}
          onOpenChange={(open) => {
            if (!open) onToggleSidePanel?.()
          }}
          side="end"
          ariaLabel={t('nav_side_panel')}
          className="w-[360px]"
          restoreFocusRef={panelToggleRef}
        >
          {sidePanel}
        </OverlayPanel>
      )}
    </div>
  )
}
