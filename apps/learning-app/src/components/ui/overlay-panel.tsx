import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

import { cn } from '@/lib/utils'

type OverlayPanelSide = 'left' | 'right'

/**
 * モバイル（<lg）の overlay サイドパネル primitive。
 *
 * Radix Dialog を流用し、自前実装では取りこぼしやすい最小モーダル要件を満たす:
 * - scroll lock: 背後の実スクロール元（`<main>` 等のネストした overflow コンテナ）も
 *   含めてスクロールを止める（Radix の `RemoveScroll`）
 * - focus trap + close 時の focus 復帰
 * - `role="dialog"` / `aria-modal="true"`（Radix Content）
 * - backdrop クリック / Esc で閉じる
 *
 * Sheet への全面移行（スライドアニメーション等）は別 Story。ここは a11y 要件のみを担保する。
 *
 * lg+ のインラインパネルは各レイアウトが別途描画する。本コンポーネントは <lg でのみ
 * マウントする想定（呼び出し側で `useIsDesktop()` 等を使ってゲートする）。
 */
function OverlayPanel({
  open,
  onOpenChange,
  side,
  ariaLabel,
  className,
  children,
}: {
  /** 開閉状態 */
  open: boolean
  /** 閉じる要求（Esc / backdrop / 外側クリック）時に false で呼ばれる */
  onOpenChange: (open: boolean) => void
  /** パネルを寄せる辺 */
  side: OverlayPanelSide
  /** スクリーンリーダー向けのパネル名（可視タイトルを持たないため必須） */
  ariaLabel: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-20 bg-foreground/20" />
        <DialogPrimitive.Content
          // Radix は外側 aria-hidden + body[data-scroll-locked] でモーダル隔離するため
          // aria-modal を付けないが、設計方針どおり明示的に付与してモーダルであることを宣言する。
          aria-modal="true"
          // 可視タイトルは持たず sr-only Title でラベル付けするため description は明示的に無し
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            // 親（例: ImmersiveLayout）の window Escape ハンドラ（教材ごと閉じる）より
            // overlay close を優先する。preventDefault で Radix の自動 dismiss を止めつつ、
            // 同じ native event の defaultPrevented を立てて親ハンドラ（!defaultPrevented ガード）を通さない。
            e.preventDefault()
            onOpenChange(false)
          }}
          className={cn(
            'fixed inset-y-0 z-20 flex w-72 max-w-[calc(100%-2rem)] flex-col bg-background shadow outline-none',
            // 上下端・寄せた辺の safe-area を確保（ノッチ / ホームインジケータ / 横向きノッチ回避）。
            // フローティング操作 UI 側と上端の扱いを揃える。env() は非該当環境では 0。
            side === 'left'
              ? 'left-0 border-r border-border pt-safe pb-safe pl-safe'
              : 'right-0 border-l border-border pt-safe pb-safe pr-safe',
            className
          )}
        >
          <DialogPrimitive.Title className="sr-only">{ariaLabel}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export { OverlayPanel }
