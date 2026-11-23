import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useDirection } from '@radix-ui/react-direction'

import { cn } from '@/lib/utils'

type OverlayPanelSide = 'start' | 'end'

/** <lg でのみマウントする overlay サイドパネル。自前では取りこぼしやすい scroll lock や focus trap を Radix Dialog に任せる */
function OverlayPanel({
  open,
  onOpenChange,
  side,
  ariaLabel,
  className,
  children,
  restoreFocusRef,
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
  /** パネルを閉じた後にフォーカスを戻す要素 */
  restoreFocusRef?: React.RefObject<HTMLElement | null>
}) {
  const direction = useDirection()
  const physicalSide: 'left' | 'right' =
    (side === 'start') === (direction === 'rtl') ? 'right' : 'left'

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-20 bg-foreground/20" />
        <DialogPrimitive.Content
          dir={direction}
          // Radix は aria-modal を付けないが、モーダルであることを明示する
          aria-modal="true"
          // 可視タイトルは持たず sr-only Title でラベル付けするため description は明示的に無し
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            // defaultPrevented を立て、教材ごと閉じる親の window Escape ハンドラより overlay を閉じるのを優先する
            e.preventDefault()
            onOpenChange(false)
          }}
          onCloseAutoFocus={(e) => {
            if (restoreFocusRef?.current) {
              e.preventDefault()
              restoreFocusRef.current.focus()
            }
          }}
          className={cn(
            'fixed inset-y-0 z-20 flex w-72 max-w-[calc(100%-2rem)] flex-col bg-background shadow outline-none',
            side === 'start' ? 'start-0 border-e' : 'end-0 border-s',
            // ノッチやホームインジケータに被らないよう、上下端と寄せた辺の safe-area を確保する
            'border-border pt-safe pb-safe',
            physicalSide === 'left' ? 'pl-safe' : 'pr-safe',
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
