import * as React from 'react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Check, FileText, Paperclip, Search, X } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'

// --- Context ---

const PromptInputContext = React.createContext<{
  disabled: boolean
  syncTextareaValue: () => void
  textareaHasValue: boolean
}>({ disabled: false, syncTextareaValue: () => {}, textareaHasValue: false })

// --- Types ---

export type PromptInputContextItem = {
  id: string
  title: string
  description?: string
  /** 選んだ時点の版を添付参照へ持ち回るためのドキュメント ID で、画面には表示しない */
  documentId?: string | null
}

// --- PromptInput ---

/** 入力欄。1 行に収まる間はアクションと横一列、収まらなくなるとアクション行が下段へ落ちる。 */
function PromptInput({
  className,
  disabled = false,
  onSubmit,
  onReset,
  children,
  ...props
}: React.ComponentProps<'form'> & {
  disabled?: boolean
}) {
  const formRef = React.useRef<HTMLFormElement>(null)
  const [hardBreak, setHardBreak] = React.useState(false)
  const [textareaHasValue, setTextareaHasValue] = React.useState(false)

  // textarea 内の明示改行では flex item が折り返されないため、アクションを下段へ送る
  const syncTextareaValue = React.useCallback(() => {
    const value = formRef.current?.querySelector('textarea')?.value ?? ''
    setHardBreak(value.includes('\n'))
    setTextareaHasValue(value.length > 0)
  }, [])

  React.useLayoutEffect(syncTextareaValue)

  // アプリ内に呼び出し元は無いが、onReset を消すと呼び出し元が form.reset() したとき改行と方向の判定が古いまま残る
  const handleReset = (e: React.FormEvent<HTMLFormElement>) => {
    onReset?.(e)
    // reset イベント中は復元後の値を読めないので、読み取りを遅らせる
    queueMicrotask(syncTextareaValue)
  }

  const contextValue = React.useMemo(
    () => ({ disabled, syncTextareaValue, textareaHasValue }),
    [disabled, syncTextareaValue, textareaHasValue]
  )

  return (
    <PromptInputContext.Provider value={contextValue}>
      <form
        ref={formRef}
        data-slot="prompt-input"
        data-hard-break={hardBreak || undefined}
        onSubmit={onSubmit}
        onReset={handleReset}
        className={cn(
          // 折返しを JS の幅計測で判定すると振動し、角丸を状態で切り替えると変形がずれるため、どちらも固定の CSS で決める
          'glass group/prompt flex flex-wrap items-center gap-2 rounded-3xl border border-input p-2 transition-[box-shadow] has-[:focus-visible]:border-ring has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-[3px]',
          className
        )}
        {...props}
      >
        {children}
      </form>
    </PromptInputContext.Provider>
  )
}

/** 空欄では親の書字方向に合わせ、入力後は内容から文字方向を自動判定する。 */
function PromptInputTextarea({
  className,
  onKeyDown,
  onInput,
  dir,
  value,
  defaultValue,
  ...props
}: React.ComponentProps<'textarea'>) {
  const { disabled, syncTextareaValue, textareaHasValue } = React.useContext(PromptInputContext)
  const hasValue = value === undefined ? textareaHasValue : String(value ?? '').length > 0
  const direction = dir ?? (hasValue ? 'auto' : undefined)

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      e.currentTarget.form?.requestSubmit()
    }
    onKeyDown?.(e)
  }

  // DOM に直接 listener を付けると React 本体より先に走り、onChange を落とす（改行が消える）
  const handleInput = (e: React.InputEvent<HTMLTextAreaElement>) => {
    onInput?.(e)
    syncTextareaValue()
  }

  return (
    <textarea
      data-slot="prompt-input-textarea"
      dir={direction}
      lang=""
      disabled={disabled}
      value={value}
      defaultValue={defaultValue}
      onKeyDown={handleKeyDown}
      onInput={handleInput}
      className={cn(
        'placeholder:text-muted-foreground field-sizing-content min-w-0 resize-none bg-transparent px-2 py-1.5 text-base outline-none disabled:cursor-not-allowed md:text-sm',
        // grow を 1 にするとアクションにも余白が分配され、入力欄の幅が壊れる
        'flex-[999_1_auto]',
        // 固定 px だけにすると、縦が短い画面で入力欄が画面を占領する
        'max-h-[min(40dvh,240px)]',
        // field-sizing 非対応ブラウザでは textarea が伸びず本文が切れるので、常に展開した形へ倒す
        'not-supports-[field-sizing:content]:min-h-16 not-supports-[field-sizing:content]:basis-full',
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
      className={cn(
        'flex flex-[1_0_auto] items-center justify-end gap-2',
        'group-data-[hard-break]/prompt:basis-full',
        className
      )}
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
      className={cn('flex-none', className)}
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
  const t = useTranslation()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleOpenChange = (next: boolean) => {
    if (next) setQuery('')
    setOpen(next)
  }

  const attachedIds = new Set(attached.map((i) => i.id))
  const filtered = query
    ? available.filter(
        (i) => !attachedIds.has(i.id) && i.title.toLowerCase().includes(query.toLowerCase())
      )
    : available.filter((i) => !attachedIds.has(i.id))

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground tap-target',
            'flex-none',
            className
          )}
        >
          <Paperclip className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        className="w-72 p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          inputRef.current?.focus()
        }}
      >
        {/* 検索 */}
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            dir={query ? 'auto' : undefined}
            lang=""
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
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start transition-colors hover:bg-muted"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <bdi
                      dir="auto"
                      lang=""
                      className="block truncate text-start text-xs font-medium text-foreground"
                    >
                      {item.title}
                    </bdi>
                    {item.description && (
                      <bdi
                        dir="auto"
                        lang=""
                        className="block truncate text-start text-[10px] text-muted-foreground"
                      >
                        {item.description}
                      </bdi>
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
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start transition-colors hover:bg-muted"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <bdi
                      dir="auto"
                      lang=""
                      className="block truncate text-start text-xs font-medium text-foreground"
                    >
                      {item.title}
                    </bdi>
                    {item.description && (
                      <bdi
                        dir="auto"
                        lang=""
                        className="block truncate text-start text-[10px] text-muted-foreground"
                      >
                        {item.description}
                      </bdi>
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
      className={cn('flex basis-full gap-1.5 overflow-x-auto px-2 pb-1', className)}
    >
      {items.map((item) => (
        <span
          key={item.id}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs text-secondary-foreground"
        >
          <FileText className="size-3 shrink-0 text-muted-foreground" />
          <bdi dir="auto" lang="" className="max-w-[120px] truncate">
            {item.title}
          </bdi>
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
