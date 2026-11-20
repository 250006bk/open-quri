import * as React from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'

export const EDITABLE_TITLE_MAX_LENGTH = 100

function TitleInput({
  initialValue,
  onSubmit,
  onEditEnd,
  ariaLabel,
  className,
}: {
  initialValue: string
  onSubmit: (next: string) => void | Promise<void>
  onEditEnd: () => void
  ariaLabel: string
  className?: string
}) {
  const t = useTranslation()
  const [draft, setDraft] = React.useState(initialValue)
  const [isSaving, setIsSaving] = React.useState(false)
  const [showSubmitError, setShowSubmitError] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const doneRef = React.useRef(false)
  const submittingRef = React.useRef(false)

  React.useEffect(() => {
    inputRef.current?.select()
  }, [])

  const finish = async () => {
    if (doneRef.current || submittingRef.current) return
    const next = draft.trim()
    if (next === '' || next === initialValue) {
      doneRef.current = true
      onEditEnd()
      return
    }
    submittingRef.current = true
    setIsSaving(true)
    try {
      await onSubmit(next)
      doneRef.current = true
      onEditEnd()
    } catch {
      setIsSaving(false)
      setShowSubmitError(true)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        autoFocus
        dir="auto"
        lang=""
        value={draft}
        // 保存中にフォーカスが失われるため disabled は採らない
        readOnly={isSaving}
        aria-label={ariaLabel}
        aria-busy={isSaving || undefined}
        onChange={(e) =>
          setDraft(Array.from(e.target.value).slice(0, EDITABLE_TITLE_MAX_LENGTH).join(''))
        }
        onBlur={() => void finish()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault()
            void finish()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            if (submittingRef.current) return
            doneRef.current = true
            onEditEnd()
          }
        }}
        className={cn(
          'min-w-0 flex-1 bg-transparent px-1 outline-none selection:bg-muted-foreground/25 selection:text-foreground',
          className
        )}
      />
      <Dialog
        open={showSubmitError}
        onOpenChange={(open) => {
          if (open) return
          setShowSubmitError(false)
          submittingRef.current = false
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            inputRef.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>{t('chat_operation_error_title')}</DialogTitle>
            <DialogDescription>{t('chat_rename_error')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button>{t('common_close')}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function EditableTitle({
  value,
  isEditing,
  onSubmit,
  onEditEnd,
  inputAriaLabel,
  className,
}: {
  value: string
  isEditing: boolean
  onSubmit: (next: string) => void | Promise<void>
  onEditEnd: () => void
  inputAriaLabel: string
  className?: string
}) {
  if (!isEditing) {
    return (
      <span className={cn('min-w-0 flex-1 truncate', className)}>
        <bdi dir="auto" lang="">
          {value}
        </bdi>
      </span>
    )
  }
  return (
    <TitleInput
      initialValue={value}
      onSubmit={onSubmit}
      onEditEnd={onEditEnd}
      ariaLabel={inputAriaLabel}
      className={className}
    />
  )
}
