import * as React from 'react'

import { cn } from '@/lib/utils'

function ChatMessage({
  className,
  role,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  role: 'user' | 'assistant'
}) {
  return (
    <div
      data-slot="chat-message"
      data-role={role}
      className={cn('flex w-full', role === 'user' && 'justify-end', className)}
      {...props}
    >
      <div
        data-slot="chat-message-bubble"
        dir={role === 'user' ? 'auto' : undefined}
        lang={role === 'user' ? '' : undefined}
        className={cn(
          'max-w-[85%]',
          role === 'user' &&
            'rounded-xl bg-secondary px-4 py-3 text-base text-foreground break-words',
          // ストリーミング中の本文長で枠が伸縮しないよう幅いっぱいに固定し、min-w-0 で中の pre を横スクロールさせる
          role === 'assistant' && 'chat-markdown w-full min-w-0 max-w-none text-foreground'
        )}
      >
        {children}
      </div>
    </div>
  )
}

function ChatMessageLoading({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="chat-message-loading" className={cn('flex w-full', className)} {...props}>
      <div className="flex items-center gap-1 py-3">
        <span className="bg-foreground/30 size-1.5 animate-bounce rounded-full [animation-delay:-0.3s]" />
        <span className="bg-foreground/30 size-1.5 animate-bounce rounded-full [animation-delay:-0.15s]" />
        <span className="bg-foreground/30 size-1.5 animate-bounce rounded-full" />
      </div>
    </div>
  )
}

export { ChatMessage, ChatMessageLoading }
