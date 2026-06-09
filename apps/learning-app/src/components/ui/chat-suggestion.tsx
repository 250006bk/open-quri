import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

function ChatSuggestions({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="chat-suggestions" className={cn('flex flex-wrap gap-2', className)} {...props}>
      {children}
    </div>
  )
}

const chatSuggestionVariants = cva(
  'cursor-pointer rounded-full border border-border bg-background text-foreground transition-colors hover:bg-secondary hover:text-foreground',
  {
    variants: {
      size: {
        default: 'px-4 py-1.5 text-sm',
        sm: 'px-3 py-1 text-xs',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
)

function ChatSuggestion({
  className,
  size,
  children,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof chatSuggestionVariants>) {
  return (
    <button
      data-slot="chat-suggestion"
      type="button"
      className={cn(chatSuggestionVariants({ size }), className)}
      {...props}
    >
      {children}
    </button>
  )
}

export { ChatSuggestions, ChatSuggestion, chatSuggestionVariants }
