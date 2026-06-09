import * as React from 'react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Check, FileText, Paperclip, Search, X } from 'lucide-react'
import { t } from '@/i18n/messages'

// --- Context ---

const PromptInputContext = React.createContext<{
  disabled: boolean
}>({ disabled: false })

// --- Types ---

export type PromptInputContextItem = {
  id: string
  title: string
  description?: string
}

// --- PromptInput ---

function PromptInput({
  className,
  disabled = false,
  onSubmit,
  children,
  ...props
}: React.ComponentProps<'form'> & {
  disabled?: boolean
}) {
  return (
    <PromptInputContext.Provider value={{ disabled }}>
      <form
        data-slot="prompt-input"
        onSubmit={onSubmit}
        className={cn(
          'glass relative rounded-xl border border-input transition-[box-shadow] has-[:focus-visible]:border-ring has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-[3px]',
          className
        )}
        {...props}
      >
        {children}
      </form>
    </PromptInputContext.Provider>
  )
}

function PromptInputTextarea({ className, onKeyDown, ...props }: React.ComponentProps<'textarea'>) {
  const { disabled } = React.useContext(PromptInputContext)

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      e.currentTarget.form?.requestSubmit()
    }
    onKeyDown?.(e)
  }

  return (
    <textarea
      data-slot="prompt-input-textarea"
      disabled={disabled}
      onKeyDown={handleKeyDown}
      className={cn(
        'placeholder:text-muted-foreground flex field-sizing-content min-h-24 w-full resize-none bg-transparent px-4 py-3 pb-14 text-base outline-none disabled:cursor-not-allowed md:text-sm',
        className
      )}
      {...props}
    />
  )
}

function PromptInputActions({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="prompt-input-actions"
      className={cn('absolute bottom-0 right-0 flex items-center justify-end gap-2 p-3', className)}
      {...props}
    >
      {children}
    </div>
  )
}

function PromptInputSubmit({ className, children, ...props }: React.ComponentProps<typeof Button>) {
  const { disabled } = React.useContext(PromptInputContext)

  return (
    <Button
      data-slot="prompt-input-submit"
      type="submit"
      size="icon-sm"
      disabled={disabled}
      className={cn(className)}
      {...props}
    >
      {children}
    </Button>
  )
}

// --- Context Picker ---

function PromptInputContextPicker({
  attached = [],
  available = [],
  onAttach,
  onDetach,
  className,
}: {
  attached?: PromptInputContextItem[]
  available?: PromptInputContextItem[]
  onAttach?: (item: PromptInputContextItem) => void
  onDetach?: (id: string) => void
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (open) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const attachedIds = new Set(attached.map((i) => i.id))
  const filtered = query
    ? available.filter(
        (i) => !attachedIds.has(i.id) && i.title.toLowerCase().includes(query.toLowerCase())
      )
    : available.filter((i) => !attachedIds.has(i.id))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target',
            className
          )}
        >
          <Paperclip className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-72 p-0">
        {/* 検索 */}
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('prompt_input_search_placeholder')}
            // open 時に auto-focus されるため、<md では 16px にして iOS Safari の自動ズームを防ぐ
            className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-xs"
          />
        </div>

        <div className="max-h-60 overflow-y-auto p-1">
          {/* 追加済み */}
          {attached.length > 0 && (
            <div>
              <p className="px-2 py-1.5 text-[10px] font-medium text-muted-foreground">
                {t('prompt_input_attached_heading')}
              </p>
              {attached.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onDetach?.(item.id)
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground">{item.title}</div>
                    {item.description && (
                      <div className="truncate text-[10px] text-muted-foreground">
                        {item.description}
                      </div>
                    )}
                  </div>
                  <Check className="size-3.5 shrink-0 text-foreground" />
                </button>
              ))}
            </div>
          )}

          {/* その他 */}
          {filtered.length > 0 && (
            <div>
              {attached.length > 0 && (
                <p className="px-2 py-1.5 text-[10px] font-medium text-muted-foreground">
                  {t('prompt_input_other_heading')}
                </p>
              )}
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onAttach?.(item)
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground">{item.title}</div>
                    {item.description && (
                      <div className="truncate text-[10px] text-muted-foreground">
                        {item.description}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* 空状態 */}
          {attached.length === 0 && filtered.length === 0 && (
            <p className="px-2 py-4 text-center text-xs text-muted-foreground">
              {query ? t('prompt_input_no_match') : t('prompt_input_no_available')}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// --- Context Chips ---

function PromptInputContextChips({
  items = [],
  onRemove,
  className,
}: {
  items?: PromptInputContextItem[]
  onRemove?: (id: string) => void
  className?: string
}) {
  if (items.length === 0) return null

  return (
    <div
      data-slot="prompt-input-context-chips"
      className={cn('flex gap-1.5 overflow-x-auto px-4 pt-3', className)}
    >
      {items.map((item) => (
        <span
          key={item.id}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs text-secondary-foreground"
        >
          <FileText className="size-3 shrink-0 text-muted-foreground" />
          <span className="max-w-[120px] truncate">{item.title}</span>
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="rounded-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          )}
        </span>
      ))}
    </div>
  )
}

export {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
  PromptInputContextChips,
}
