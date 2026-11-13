import { Button } from '@quri/ui/button'
import { ResultSummary, AnswerReviewCard } from '@/features/quiz'
import { useTranslation } from '@/i18n/messages'
import { resolveTopicName } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'

// --- View model types (screen-owned, contract 非依存) ---

export interface QuizResultTopicScore {
  topic_slug: string
  names: Array<{ locale: 'ja' | 'en'; name: string }>
  correct_count: number
  total_count: number
}

export interface QuizResultAnswer {
  question_id: string
  question_text: string
  locale?: string
  topics: Array<{ slug: string; names: Array<{ locale: 'ja' | 'en'; name: string }> }>
  is_skipped: boolean
  is_correct: boolean
  answer?: string | null
  correct_answer: string
  explanation: string | null
  elapsed_ms: number
}

export interface QuizResultData {
  total_questions: number
  score: number
  total_elapsed_ms: number
  topic_scores: QuizResultTopicScore[]
  answers: QuizResultAnswer[]
}

interface QuizResultScreenProps {
  result: QuizResultData
  onRetry: () => void
  onBack: () => void
}

export default function QuizResultScreen({ result, onRetry, onBack }: QuizResultScreenProps) {
  const t = useTranslation()
  // トピック名は UI 文言とは別に、設定された display locale で解決する。
  const locale = useLocaleStore((s) => s.locale)
  return (
    <div className="h-full overflow-y-auto p-4 pt-10">
      <div className="mx-auto max-w-2xl space-y-10">
        <ResultSummary
          totalQuestions={result.total_questions}
          correctCount={result.score}
          totalElapsedMs={result.total_elapsed_ms}
          // resolveTopicName で viewer→他 locale の 2 段解決に統一し、両 locale
          // 欠落 (null) のトピックはスコア行ごと skip する (AnswerReviewCard /
          // LecturePage と同じ対称性)。slug 露出のフォールバックは行わない。
          topicScores={result.topic_scores.flatMap((t) => {
            const name = resolveTopicName(t.names, locale, t.topic_slug)
            if (name === null) return []
            return [
              {
                slug: t.topic_slug,
                name,
                correct: t.correct_count,
                total: t.total_count,
              },
            ]
          })}
        />

        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onBack}>
            {t('quiz_result_back_button')}
          </Button>
          <Button size="sm" className="flex-1" onClick={onRetry}>
            {t('quiz_result_retry_button')}
          </Button>
        </div>

        <div className="space-y-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            {t('quiz_result_questions_heading')}
          </p>
          {result.answers.map((answer, index) => (
            <AnswerReviewCard
              key={answer.question_id}
              questionNumber={index + 1}
              questionText={answer.question_text}
              contentLocale={answer.locale}
              topics={answer.topics}
              isCorrect={answer.is_correct}
              userAnswer={answer.answer ?? null}
              correctAnswer={answer.correct_answer}
              explanation={answer.explanation}
            />
          ))}
        </div>

        <div className="flex gap-2 pb-4">
          <Button variant="outline" size="sm" className="flex-1" onClick={onBack}>
            {t('quiz_result_back_button')}
          </Button>
          <Button size="sm" className="flex-1" onClick={onRetry}>
            {t('quiz_result_retry_button')}
          </Button>
        </div>
      </div>
    </div>
  )
}
