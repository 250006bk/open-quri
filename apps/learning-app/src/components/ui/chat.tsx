import * as React from 'react'
import { AlertCircle } from 'lucide-react'

import { cn } from '@/lib/utils'

function ChatPanel({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="chat-panel" className={cn('flex h-full w-full flex-col', className)} {...props}>
      {children}
    </div>
  )
}

function ChatPanelHeader({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-panel-header"
      className={cn('flex items-center justify-between px-4 py-2.5', className)}
      {...props}
    >
      {children}
    </div>
  )
}

const ChatPanelMessages = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="chat-panel-messages"
      className={cn('flex flex-1 flex-col overflow-y-auto px-4 py-4', className)}
      {...props}
    >
      {children}
    </div>
  )
)

function ChatPanelFooter({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-panel-footer"
      // 下端 safe-area（ホームインジケータ回避）は overlay コンテナ側（OverlayPanel の pb-safe）が
      // 所有する。ここで env を足すと overlay 内で二重適用になるため基準 pb のみとする。
      className={cn('px-4 pb-4', className)}
      {...props}
    >
      {children}
    </div>
  )
}

function ChatPanelErrorBanner({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-panel-error-banner"
      data-testid="chat-panel-error-banner"
      className={cn(
        'flex items-center gap-2 px-4 py-2 text-sm text-destructive-foreground bg-destructive/10',
        className
      )}
      {...props}
    >
      <AlertCircle className="size-4 shrink-0" />
      {children}
    </div>
  )
}

export { ChatPanel, ChatPanelHeader, ChatPanelMessages, ChatPanelFooter, ChatPanelErrorBanner }
