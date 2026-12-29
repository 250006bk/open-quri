import { useId, type FocusEventHandler, type ReactNode, type Ref } from 'react'
import { CircleAlert } from 'lucide-react'
import { useTranslation, type MessageKey } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import { countNoteBodyChars, NOTE_BODY_MAX_CHARS } from '../lib/noteBody'
import type { NoteSaveStatus } from '../types'

// plaintext では、改行で区切った段落ごとに文字の方向が決まる（dir="auto" だけでは欄全体が同じ方向になる）
const NOTE_TEXT_CLASSES =
  'col-start-1 row-start-1 w-full min-w-0 whitespace-pre-wrap break-words text-base leading-normal text-foreground [unicode-bidi:plaintext] md:text-sm'

const FAILURE_MESSAGE_KEYS: Partial<Record<NoteSaveStatus, MessageKey>> = {
  unreachable: 'material_note_status_unreachable',
  deleted: 'material_note_status_deleted',
  cannot_create: 'material_note_status_cannot_create',
  forbidden: 'material_note_status_forbidden',
  invalid: 'material_note_status_invalid',
  limit_reached: 'material_note_status_limit_reached',
}

export type NoteEditorProps = {
  /** スクリーンリーダーが読み上げる入力欄の名前 */
  label: string
  value: string
  saveStatus: NoteSaveStatus
  readOnly?: boolean
  placeholder?: string
  /** 記入時ページの表示。本文の下の行の先頭に置く */
  pageChip?: ReactNode
  /** 削除ボタン。本文の下の行の末尾に置く */
  deleteAction?: ReactNode
  textareaRef?: Ref<HTMLTextAreaElement>
  onChange: (value: string) => void
  onBlur: FocusEventHandler<HTMLTextAreaElement>
}

/** 付箋 1 件のカード。本文はプレーンテキストの入力欄にする。保存できなかった理由と字数の超過は欄の下に表示し、スクリーンリーダーにも伝える */
export function NoteEditor({
  label,
  value,
  saveStatus,
  readOnly,
  placeholder,
  pageChip,
  deleteAction,
  textareaRef,
  onChange,
  onBlur,
}: Readonly<NoteEditorProps>) {
  const t = useTranslation()
  const statusId = useId()
  const overById = useId()
  const overBy = Math.max(0, countNoteBodyChars(value) - NOTE_BODY_MAX_CHARS)
  const failureKey = FAILURE_MESSAGE_KEYS[saveStatus]

  let message: string | null = null
  if (overBy > 0) message = t('material_note_too_long', { max: NOTE_BODY_MAX_CHARS })
  else if (failureKey) message = t(failureKey)

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 transition-[color,box-shadow] has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/50">
      {/* 同じ本文を入れた見えない要素を重ね、その高さに textarea を合わせる（field-sizing に対応していないブラウザでも本文が切れない） */}
      <div className="grid">
        <div aria-hidden dir="auto" lang="" className={cn(NOTE_TEXT_CLASSES, 'invisible')}>
          {`${value || placeholder || ''} `}
        </div>
        <textarea
          ref={textareaRef}
          aria-label={label}
          aria-describedby={overBy > 0 ? `${statusId} ${overById}` : statusId}
          aria-invalid={overBy > 0 || undefined}
          dir="auto"
          lang=""
          rows={1}
          value={value}
          readOnly={readOnly}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          onKeyDown={(e) => {
            if (e.key !== 'Escape' || e.nativeEvent.isComposing || e.keyCode === 229) return
            // デスクトップでは、Esc で教材ページが閉じないようにして、欄からフォーカスを外す（モバイルのオーバーレイでは、先に Radix がパネルを閉じる）
            e.preventDefault()
            e.currentTarget.blur()
          }}
          className={cn(
            NOTE_TEXT_CLASSES,
            'resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground'
          )}
        />
      </div>
      <p className={cn('flex items-start gap-1.5 text-xs text-destructive', message && 'mt-2')}>
        {message && <CircleAlert aria-hidden className="size-3.5 shrink-0 translate-y-0.5" />}
        <span>
          <output id={statusId}>{message}</output>
          {/* 超過した字数は 1 字ごとに変わる。そのたびに読み上げないよう output の外に置き、欄の aria-describedby からだけ参照する */}
          {overBy > 0 && <span id={overById}>{t('material_note_over_by', { over: overBy })}</span>}
        </span>
      </p>
      {(pageChip || deleteAction) && (
        <div className="mt-1 flex items-center gap-2">
          {pageChip && <div className="min-w-0">{pageChip}</div>}
          {deleteAction}
        </div>
      )}
    </div>
  )
}
