import { Check, FileText } from 'lucide-react'
import { Badge } from '@quri/ui/badge'
import type { components } from '@quri/contracts/types'
import { t } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import { resolveTopicName } from '@/lib/i18n'

type QuestionTopicRef = components['schemas']['QuestionTopicRef']
type QuestionSource = components['schemas']['QuestionSource']

interface AnswerReviewCardProps {
  questionNumber: number
  questionText: string
  topics: QuestionTopicRef[]
  isCorrect: boolean
  userAnswer: string | null
  correctAnswer: string
  /**
   * 講師が設定した解説文。`null` の場合は解説セクションを描画しない。
   * 空文字列は API 側のバリデーションで reject されるため、ここでは空文字判定を行わない。
   */
  explanation: string | null
  /**
   * 問題の出典。省略・`null` は出典を持たない問題（旧サーバーを含む）で、何も描画しない。
   * 元の言語版が削除されて `document_id` / `material_id` が `null` の出典は「記録なし」を表示し、
   * 別の言語版へ誘導しない。
   */
  source?: QuestionSource | null
  /** 出典を開く。生成時に固定された教材・言語版・revision・ページをそのまま渡す。 */
  onSourceClick?: (source: QuestionSource) => void
}

function formatAnswerLabel(answer: string): string {
  if (answer === 'yes') return t('quiz_answer_yes')
  if (answer === 'no') return t('quiz_answer_no')
  return answer
}

export default function AnswerReviewCard({
  questionNumber,
  questionText,
  topics,
  isCorrect,
  userAnswer,
  correctAnswer,
  explanation,
  source,
  onSourceClick,
}: AnswerReviewCardProps) {
  const locale = useLocaleStore((s) => s.locale)
  return (
    <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm">
      <div className="p-6">
        {/* Header */}
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-secondary-foreground">
              {t('quiz_answer_question_label', { number: questionNumber })}
            </span>
            {userAnswer == null ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {t('quiz_result_skipped_badge')}
              </span>
            ) : isCorrect ? (
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-950/50 dark:text-green-300">
                {t('quiz_result_correct_badge')}
              </span>
            ) : (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {t('quiz_result_incorrect_badge')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {topics.map((topic) => {
              const name = resolveTopicName(topic.names, locale, topic.slug)
              if (name === null) return null
              return (
                <Badge key={topic.slug} variant="secondary" className="text-xs">
                  {name}
                </Badge>
              )
            })}
          </div>
        </div>

        {/* Question */}
        <p className="mb-4 text-base leading-relaxed">{questionText}</p>

        {/* Answer choices — yes_no タイプ固定。他タイプ対応時に拡張 */}
        <div className="grid grid-cols-2 gap-2" role="list">
          {(['yes', 'no'] as const).map((choice) => {
            const isUserChoice = choice === userAnswer
            const isCorrectChoice = choice === correctAnswer
            const isWrongChoice = isUserChoice && !isCorrect

            let style = ''
            let icon: React.ReactNode = null
            const label = formatAnswerLabel(choice)
            let ariaLabel = label

            if (isUserChoice && isCorrect) {
              ariaLabel = t('quiz_result_user_correct_aria', { answer: label })
              style =
                'border-green-700 bg-green-50 font-medium text-green-700 dark:border-green-400 dark:bg-green-950/50 dark:text-green-300'
              icon = <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
            } else if (isWrongChoice) {
              ariaLabel = t('quiz_result_user_incorrect_aria', { answer: label })
              style = 'border-primary bg-primary/5 font-medium text-primary'
            } else if (isCorrectChoice && !isCorrect) {
              ariaLabel = t('quiz_result_correct_answer_aria', { answer: label })
              style = 'font-medium text-green-700 dark:text-green-300'
              icon = <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
            } else if (!isUserChoice && isCorrect) {
              style = 'text-muted-foreground'
            } else if (!isCorrectChoice && userAnswer == null) {
              style = 'text-muted-foreground'
            }

            return (
              <span
                key={choice}
                role="listitem"
                aria-label={ariaLabel}
                className={`relative inline-flex items-center justify-center rounded-lg border px-4 py-2 text-sm ${style}`}
              >
                {label}
                {icon && <span className="absolute right-3">{icon}</span>}
              </span>
            )
          })}
        </div>

        {explanation != null && (
          <div className="mt-4 rounded-lg bg-muted/40 p-4">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {t('quiz_result_explanation_heading')}
            </p>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{explanation}</p>
          </div>
        )}

        {source != null && (
          <div className="mt-4">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {t('quiz_result_source_heading')}
            </p>
            {source.document_id != null && source.material_id != null ? (
              <button
                type="button"
                onClick={() => onSourceClick?.(source)}
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-secondary/80"
              >
                <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate">{source.title}</span>
                {source.page_number != null && (
                  <span className="shrink-0 text-xs text-foreground/60">
                    p.{source.page_number}
                  </span>
                )}
              </button>
            ) : (
              <p className="text-sm text-muted-foreground">{t('quiz_result_source_none')}</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
