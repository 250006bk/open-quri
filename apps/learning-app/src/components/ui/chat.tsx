import * as React from 'react'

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

/** 回答の表示中にスクロールバーが出て本文幅が縮み組み直されないよう、gutter を常に確保する */
const ChatPanelMessages = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="chat-panel-messages"
      className={cn(
        'flex flex-1 flex-col overflow-y-auto px-4 py-4 [scrollbar-gutter:stable]',
        className
      )}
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
      // 下端 safe-area は OverlayPanel の pb-safe が持つため、ここで足すと二重になる
      className={cn('px-4 pb-4', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export { ChatPanel, ChatPanelHeader, ChatPanelMessages, ChatPanelFooter }
