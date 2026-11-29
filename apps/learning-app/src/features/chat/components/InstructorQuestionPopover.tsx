import { useState } from 'react'
import { CircleCheck, Hand, Info, Loader2, MapPin, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ChatMessageAction } from '@/components/ui/chat-message-actions'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { INSTRUCTOR_QUESTION_COACHMARK_TITLE_ID } from './InstructorQuestionCoachmark'

export type InstructorQuestionPopoverProps = {
  /** Popover の開閉状態。呼び出し側が保持する。 */
  open: boolean
  /** 開閉トグル。 */
  onOpenChange: (open: boolean) => void
  /** スコープ設定済みかつオープンな講師への質問が無いとき true。 */
  canAskInstructor: boolean
  /** 押せない理由 (canAskInstructor=false のとき tooltip に表示)。 */
  disabledReason?: string
  /** 送信先スコープの表示名 (例: コース名 / 講義名)。 */
  scopeLabel?: string
  /** 送信先スコープ名の翻訳 locale。省略時は本文方向を自動判定する。 */
  scopeLabelLocale?: string
  /** 質問文の既定値。その回答に対応する自分の質問 (編集可能)。 */
  initialQuestion: string
  /** 送信。編集後の question_text を渡す。 */
  onSubmit: (questionText: string) => void
  /** 送信中。入力・送信を無効化し、popover を閉じさせない。 */
  isSubmitting?: boolean
  /** バリデーションエラー (422)。フィールド近傍に inline 表示する。 */
  validationError?: string | null
  /** 送信成功 (201) 後。canAskInstructor=false に転じても閉じるまで確認ビューを出し続ける。 */
  submitted?: boolean
  highlighted?: boolean
}

/** 送信・エラー処理は ChatPage が担い、ここは表示と 422 の inline 表示だけを持つ。 */
export function InstructorQuestionPopover({
  open,
  onOpenChange,
  canAskInstructor,
  disabledReason,
  scopeLabel,
  scopeLabelLocale,
  initialQuestion,
  onSubmit,
  isSubmitting = false,
  validationError,
  submitted = false,
  highlighted = false,
}: InstructorQuestionPopoverProps) {
  const t = useTranslation()
  const [questionText, setQuestionText] = useState(initialQuestion)

  // 前回の編集を持ち越さないよう、開いた瞬間に render 中の同期更新で既定値へ戻す (React 推奨)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setQuestionText(initialQuestion)
  }

  // フォーム/確認ビューを開いている間は通常表示のままにする
  const showDisabled = !canAskInstructor && !open

  // AI 回答ごとにラベルが並ぶ冗長さを避けるため、アイコンのみにしてラベルは aria-label と tooltip で出す
  const triggerButton = (
    <ChatMessageAction
      type="button"
      label={t('chat_ask_instructor_button')}
      aria-disabled={showDisabled ? true : undefined}
      // 色だけでは案内対象を読み上げられないので、見出しを aria-describedby で結ぶ。
      aria-describedby={highlighted ? INSTRUCTOR_QUESTION_COACHMARK_TITLE_ID : undefined}
      className={cn(
        'text-secondary-foreground hover:text-foreground',
        showDisabled && 'cursor-not-allowed opacity-50 hover:text-secondary-foreground',
        highlighted && 'text-accent hover:text-accent'
      )}
    >
      <Hand className="size-4" aria-hidden="true" />
    </ChatMessageAction>
  )

  // disabled 属性ではなく aria-disabled なので、ボタンが hover/focus を拾い理由の tooltip が出る
  if (showDisabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
        {disabledReason && <TooltipContent>{disabledReason}</TooltipContent>}
      </Tooltip>
    )
  }

  const isEmpty = questionText.trim().length === 0
  const canSubmit = !isSubmitting && !isEmpty

  const handleSubmit = () => {
    if (!canSubmit) return
    onSubmit(questionText)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // 送信中は閉じさせない (onError → 状態復元中の silent close を避ける)。
        if (!next && isSubmitting) return
        onOpenChange(next)
      }}
    >
      {/* アイコンのみなので、有効時もホバーで「講師にも質問する」を tooltip 表示する。 */}
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t('chat_ask_instructor_button')}</TooltipContent>
      </Tooltip>
      {/* avoidCollisions(既定 true) で上下を自動 flip。collisionPadding で端から少し離す。 */}
      <PopoverContent align="start" collisionPadding={8} className="w-80 p-4">
        {submitted ? (
          // 送信後の確認ビュー: ベストエフォートで対応する旨を必ず見せる。
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-1.5 text-base font-medium text-foreground md:text-sm">
              <CircleCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
              {t('chat_ask_instructor_sent_title')}
            </p>
            <p className="text-sm text-secondary-foreground md:text-xs">
              {t('chat_ask_instructor_best_effort')}
            </p>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => onOpenChange(false)}>
                {t('chat_ask_instructor_close')}
              </Button>
            </div>
          </div>
        ) : (
          // 送信フォーム。
          <div className="flex flex-col gap-3">
            {/* iOS ズーム回避の textarea (16/14) とそろえ、モバイルで textarea だけ大きく見せない */}
            <p className="text-base font-medium text-foreground md:text-sm">
              {t('chat_ask_instructor_title')}
            </p>

            <p className="flex items-center gap-1.5 text-sm text-secondary-foreground md:text-xs">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t('chat_instructor_question_scope_prefix')}
                <span
                  className="font-medium text-foreground"
                  {...getContentLocaleAttributes(scopeLabelLocale)}
                >
                  {scopeLabel}
                </span>
              </span>
            </p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="instructorQuestion-question" className="text-sm md:text-xs">
                {t('chat_ask_instructor_question_label')}
              </Label>
              <Textarea
                id="instructorQuestion-question"
                dir="auto"
                lang=""
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                placeholder={t('chat_ask_instructor_question_placeholder')}
                rows={4}
                disabled={isSubmitting}
                aria-invalid={validationError ? true : undefined}
              />
              {validationError && (
                <p role="alert" className="text-sm text-destructive md:text-xs">
                  {validationError}
                </p>
              )}
            </div>

            {/* 入力ではないので iOS ズームの懸念がなく、text-xs 固定で小さく出す */}
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5 shrink-0 translate-y-0.5" aria-hidden="true" />
              <span>{t('chat_ask_instructor_best_effort')}</span>
            </p>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                {t('chat_ask_instructor_cancel')}
              </Button>
              <Button size="sm" onClick={handleSubmit} disabled={!canSubmit}>
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {t('chat_ask_instructor_submit')}
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
