import { Badge } from '@quri/ui/badge'
import { Button } from '@quri/ui/button'
import { Textarea } from '@quri/ui/textarea'
import { Label } from '@quri/ui/label'
import { useTranslation } from '@/i18n/messages'
import { getContentLocaleAttributes } from '@/lib/content-locale'
export type QuestionType = 'text' | 'yes_no' | 'single_choice' | 'multiple_choice'

interface QuestionCardProps {
  questionNumber: number
  questionType: QuestionType
  questionText: string
  /** 問題文の選択済み翻訳 locale。 */
  /** 問題本文の翻訳 locale。省略時は本文から方向を自動判定する。 */
  contentLocale?: string
  topicName?: string
  options?: string[]
  selectedAnswers: string[]
  textAnswer?: string
  onAnswerChange: (answers: string[]) => void
  onTextChange?: (text: string) => void
  onConfirm?: () => void
  confirmDisabled?: boolean
  onSkip?: () => void
}

export default function QuestionCard({
  questionNumber,
  questionType,
  questionText,
  contentLocale,
  topicName,
  options = [],
  selectedAnswers,
  textAnswer = '',
  onAnswerChange,
  onTextChange,
  onConfirm,
  confirmDisabled,
  onSkip,
}: QuestionCardProps) {
  const t = useTranslation()
  const handleSingleSelect = (value: string) => {
    onAnswerChange(selectedAnswers.includes(value) ? [] : [value])
  }

  const handleMultiSelect = (value: string) => {
    if (selectedAnswers.includes(value)) {
      onAnswerChange(selectedAnswers.filter((a) => a !== value))
    } else {
      onAnswerChange([...selectedAnswers, value])
    }
  }

  return (
    <div className="min-h-[280px] w-full rounded-xl border bg-card p-6 shadow-sm">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-secondary-foreground">
          {t('quiz_answer_question_label', { number: questionNumber })}
        </span>
        {topicName && (
          <Badge variant="secondary" className="text-xs">
            {topicName}
          </Badge>
        )}
      </div>

      {/* Question text */}
      <p {...getContentLocaleAttributes(contentLocale)} className="mb-4 text-base leading-relaxed">
        {questionText}
      </p>

      {/* Answer area */}
      {questionType === 'text' && (
        <div>
          <Label htmlFor="text-answer" className="sr-only">
            {t('quiz_answer_input_label')}
          </Label>
          <Textarea
            id="text-answer"
            dir="auto"
            lang=""
            value={textAnswer}
            onChange={(e) => onTextChange?.(e.target.value)}
            placeholder={t('quiz_answer_text_placeholder')}
            className="min-h-[120px] resize-none"
            rows={5}
          />
        </div>
      )}

      {questionType === 'yes_no' && (
        <div className="space-y-2">
          {[
            { value: 'yes', label: t('quiz_answer_yes') },
            { value: 'no', label: t('quiz_answer_no') },
          ].map(({ value, label }) => (
            <button
              type="button"
              key={value}
              className={`w-full cursor-pointer rounded-lg border p-4 text-start text-sm transition-colors ${
                selectedAnswers.includes(value)
                  ? 'border-primary bg-primary/5 font-medium text-primary'
                  : 'hover:bg-accent'
              }`}
              onClick={() => handleSingleSelect(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {questionType === 'single_choice' && (
        <div className="space-y-2">
          {options.map((option, idx) => (
            <button
              type="button"
              key={idx}
              className={`w-full cursor-pointer rounded-lg border p-4 text-start text-sm transition-colors ${
                selectedAnswers.includes(option)
                  ? 'border-primary bg-primary/5 font-medium text-primary'
                  : 'hover:bg-accent'
              }`}
              onClick={() => handleSingleSelect(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      {questionType === 'multiple_choice' && (
        <div className="space-y-2">
          {options.map((option, idx) => (
            <label
              key={idx}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                selectedAnswers.includes(option) ? 'border-primary bg-primary/5' : 'hover:bg-accent'
              }`}
              onClick={() => handleMultiSelect(option)}
            >
              <div
                className={`flex size-5 shrink-0 items-center justify-center rounded-md border-2 ${
                  selectedAnswers.includes(option)
                    ? 'border-primary bg-primary'
                    : 'border-muted-foreground/30'
                }`}
              >
                {selectedAnswers.includes(option) && (
                  <svg className="size-3 text-primary-foreground" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M2 6L5 9L10 3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              <span className="text-sm">{option}</span>
            </label>
          ))}
          <p className="text-xs text-muted-foreground">{t('quiz_answer_multi_select_note')}</p>
        </div>
      )}

      {/* Action buttons */}
      {(onSkip || onConfirm) && (
        <div className="mt-4 flex gap-2">
          {onSkip && (
            <Button variant="outline" className="flex-1" onClick={onSkip}>
              {t('quiz_answer_skip_button')}
            </Button>
          )}
          {onConfirm && (
            <Button className="flex-1" onClick={onConfirm} disabled={confirmDisabled}>
              {t('quiz_answer_confirm_button')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
