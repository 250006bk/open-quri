import { formatTimeClock } from '../format'
import TopicScoreList from './TopicScoreList'
import type { TopicScoreItem } from './TopicScoreList'
import { useTranslation } from '@/i18n/messages'

interface ResultSummaryProps {
  totalQuestions: number
  correctCount: number
  totalElapsedMs: number
  topicScores: TopicScoreItem[]
}

export default function ResultSummary({
  totalQuestions,
  correctCount,
  totalElapsedMs,
  topicScores,
}: ResultSummaryProps) {
  const t = useTranslation()
  const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0

  return (
    <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm p-6">
      {/* Overall score */}
      <div className="mb-6 text-center space-y-2">
        <p className="text-xs text-muted-foreground">{t('quiz_result_overall_heading')}</p>
        <div className="text-5xl font-bold tabular-nums">{percentage}%</div>
        <p className="text-sm text-secondary-foreground">
          {t('quiz_result_correct_summary', { correct: correctCount, total: totalQuestions })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('quiz_result_total_time', { time: formatTimeClock(totalElapsedMs) })}
        </p>
        <div className="mx-auto w-1/3">
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Topic breakdown */}
      <TopicScoreList topics={topicScores} />
    </div>
  )
}
