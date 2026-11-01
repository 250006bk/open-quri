import { Hand, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useTranslation } from '@/i18n/messages'

/** 同時に 2 つ出すと id が重複し、aria-describedby の参照先が壊れる。 */
export const INSTRUCTOR_QUESTION_COACHMARK_TITLE_ID = 'instructor-question-coachmark-title'

export type InstructorQuestionCoachmarkProps = {
  onDismiss: () => void
}

export function InstructorQuestionCoachmark({ onDismiss }: InstructorQuestionCoachmarkProps) {
  const t = useTranslation()
  return (
    <div
      role="note"
      className="mt-2 flex w-full max-w-[22rem] items-start gap-2.5 rounded-xl border border-border bg-card p-4 [&_p]:my-0"
    >
      <span className="flex size-6 shrink-0 items-center justify-center text-accent">
        <Hand className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p
            id={INSTRUCTOR_QUESTION_COACHMARK_TITLE_ID}
            className="min-w-0 flex-1 text-sm/6 font-medium text-foreground"
          >
            {t('chat_ask_instructor_coachmark_title')}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('chat_ask_instructor_coachmark_close')}
            onClick={onDismiss}
            className="-my-2 -mr-2 size-11 shrink-0 text-secondary-foreground hover:text-foreground lg:-my-1 lg:size-8"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <p className="text-xs/5 text-secondary-foreground">
          {t('chat_ask_instructor_coachmark_body')}
        </p>
        {/* 2 文を 1 つの p にまとめると、語間に空白を置く言語で文どうしがつながる。 */}
        <p className="text-xs/5 text-secondary-foreground">
          {t('chat_ask_instructor_best_effort')}
        </p>
      </div>
    </div>
  )
}
