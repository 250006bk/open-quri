import * as React from 'react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

function ChatMessageActions({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="chat-message-actions"
      className={cn('flex items-center gap-0.5 mt-1', className)}
      {...props}
    >
      {children}
    </div>
  )
}

function ChatMessageAction({
  className,
  active = false,
  label,
  children,
  ...props
}: React.ComponentProps<typeof Button> & {
  active?: boolean
  label: string
}) {
  return (
    <Button
      data-slot="chat-message-action"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      className={cn(active ? 'text-primary' : 'text-secondary-foreground', className)}
      {...props}
    >
      {children}
    </Button>
  )
}

export { ChatMessageActions, ChatMessageAction }
