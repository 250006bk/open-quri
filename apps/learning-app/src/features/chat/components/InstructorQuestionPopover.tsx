import { useState } from 'react'
import { CircleCheck, Hand, Info, Loader2, MapPin, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ChatMessageAction } from '@/components/ui/chat-message-actions'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { INSTRUCTOR_QUESTION_COACHMARK_TITLE_ID } from './InstructorQuestionCoachmark'

export type InstructorQuestionPopoverProps = {
  /** Popover の開閉状態。呼び出し側が保持する。 */
  open: boolean
  /** 開閉トグル。 */
  onOpenChange: (open: boolean) => void
  /**
   * 送信可能か。スコープ設定済みかつオープンな講師への質問が無いとき true。
   * false かつ閉じている間はボタンを押せず、理由を tooltip で表示する。
   */
  canAskInstructor: boolean
  /** 押せない理由 (canAskInstructor=false のとき tooltip に表示)。 */
  disabledReason?: string
  /** 送信先スコープの表示名 (例: コース名 / 講義名)。 */
  scopeLabel?: string
  /** 質問文の既定値。その回答に対応する自分の質問 (編集可能)。 */
  initialQuestion: string
  /** 送信。編集後の question_text を渡す。 */
  onSubmit: (questionText: string) => void
  /** 送信中。入力・送信を無効化し、popover を閉じさせない。 */
  isSubmitting?: boolean
  /** バリデーションエラー (422)。フィールド近傍に inline 表示する。 */
  validationError?: string | null
  /**
   * 送信成功 (201) 後。true の間は popover 内をフォームから確認ビューへ切り替え、
   * 「ベストエフォートで対応・返信は保証しない」旨を表示する。送信直後に講師への質問が
   * open になり canAskInstructor=false に転じても、確認ビューは閉じるまで表示し続ける。
   */
  submitted?: boolean
  highlighted?: boolean
}

/**
 * 「講師にも質問する」ボタン + 送信フォーム (presentational)。
 *
 * AI 回答下のアクション行に置くラベル付きボタン。押すとボタン近傍に Popover で送信フォームを
 * 開き、その回答に対応する自分の質問を既定値 (編集可) として講師に質問する。送信が
 * 成功すると確認ビューに切り替わり、ベストエフォート対応 (返信は保証しない) である旨を伝える。
 *
 * スコープ未設定、またはオープンな講師への質問がある間は新規送信できないため、閉じている
 * ときはボタンを aria-disabled にして tooltip で理由を表示する。送信・エラー処理 (201/404/409/422)
 * の orchestration は ChatPage が担い、本コンポーネントは表示と 422 の inline 表示のみを持つ。
 */
export function InstructorQuestionPopover({
  open,
  onOpenChange,
  canAskInstructor,
  disabledReason,
  scopeLabel,
  initialQuestion,
  onSubmit,
  isSubmitting = false,
  validationError,
  submitted = false,
  highlighted = false,
}: InstructorQuestionPopoverProps) {
  const t = useTranslation()
  const [questionText, setQuestionText] = useState(initialQuestion)

  // 開いた瞬間に既定値へリセットする (前回の編集を持ち越さない)。effect ではなく
  // render 中の同期更新で行う (React 推奨の「prop 変化に合わせた state 調整」)。
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setQuestionText(initialQuestion)
  }

  // 閉じていて、かつ新規送信できないときだけボタンを無効表示にする。
  // (開いている間 = フォーム/確認ビュー表示中はボタンを通常表示のままにする)
  const showDisabled = !canAskInstructor && !open

  // アイコンのみのボタン（copy/feedback と同じ icon-sm ghost）。AI 回答ごとにラベルが並ぶ冗長さを
  // 避けるため、ラベルは aria-label + tooltip（有効時=「講師にも質問する」/ 無効時=理由）で出す。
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

  // 押せず、かつ閉じているとき: popover は開かず、理由を tooltip で表示する。
  // aria-disabled (disabled 属性ではない) なのでボタンは hover/focus を拾え、tooltip が出る。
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
            {/* textarea が iOS ズーム回避で text-base md:text-sm (16/14) なので、見出し・キャプション
                も同じ刻みでレスポンシブにし、モバイルで textarea だけ大きく見えないようにする。 */}
            <p className="text-base font-medium text-foreground md:text-sm">
              {t('chat_ask_instructor_title')}
            </p>

            <p className="flex items-center gap-1.5 text-sm text-secondary-foreground md:text-xs">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t('chat_instructor_question_scope_prefix')}
                <span className="font-medium text-foreground">{scopeLabel}</span>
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

            {/* 送信前にもベストエフォートである旨を小さく注記する（送信後の確認とも同文言）。
                注釈は入力ではないので iOS ズーム懸念がなく、text-xs 固定で小さく出す。 */}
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
