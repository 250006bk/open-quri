import type { ComponentProps } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { GripVertical } from 'lucide-react'
import { cn } from '../lib/utils'

// --- ResizablePanelGroup ---

/**
 * リサイズ可能なパネルグループ。
 * `react-resizable-panels` v4 の `Group` の薄いラッパ。
 * 方向は `orientation="horizontal" | "vertical"` で指定する（デフォルトは horizontal）。
 */
export function ResizablePanelGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return (
    <Group
      data-slot="resizable-panel-group"
      className={cn('flex h-full w-full aria-[orientation=vertical]:flex-col', className)}
      {...props}
    />
  )
}

// --- ResizablePanel ---

/**
 * リサイズ可能なパネル。
 * `defaultSize` に初期サイズ（パーセント）を指定する。
 * `minSize` / `maxSize` で制約をかけられる。
 */
export function ResizablePanel({ className, ...props }: ComponentProps<typeof Panel>) {
  return <Panel data-slot="resizable-panel" className={cn('overflow-auto', className)} {...props} />
}

// --- ResizableHandle ---

/**
 * パネル間のドラッグハンドル。
 * 細い境界線を表示し、ホバー/フォーカス時にアクティブ表示になる。
 * `withHandle` でグリップアイコンを表示可能。
 */
export function ResizableHandle({
  className,
  withHandle,
  ...props
}: ComponentProps<typeof Separator> & { withHandle?: boolean }) {
  return (
    <Separator
      data-slot="resizable-handle"
      className={cn(
        'relative flex w-px items-center justify-center bg-border',
        'after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1',
        'aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full',
        className
      )}
      {...props}
    >
      {withHandle && (
        <div className="z-10 flex h-4 w-3 items-center justify-center rounded-sm border border-border bg-background">
          <GripVertical className="size-2.5 text-muted-foreground" />
        </div>
      )}
    </Separator>
  )
}
