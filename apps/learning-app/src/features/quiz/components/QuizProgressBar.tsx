import { useTranslation } from '@/i18n/messages'

interface QuizProgressBarProps {
  total: number
  answeredIndices: Set<number>
  currentIndex: number
  onNavigate?: (index: number) => void
}

export default function QuizProgressBar({
  total,
  answeredIndices,
  currentIndex,
  onNavigate,
}: QuizProgressBarProps) {
  const t = useTranslation()
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }, (_, i) => {
        const isAnswered = answeredIndices.has(i)
        const isCurrent = i === currentIndex
        const Tag = onNavigate ? 'button' : 'span'
        return (
          <Tag
            key={i}
            onClick={onNavigate ? () => onNavigate(i) : undefined}
            className={`size-3 rounded-full transition-colors ${
              isCurrent ? 'ring-2 ring-primary ring-offset-2' : ''
            } ${isAnswered ? 'bg-primary' : 'bg-secondary'}`}
            aria-label={
              isAnswered
                ? t('quiz_progress_question_answered_aria', { number: i + 1 })
                : t('quiz_progress_question_unanswered_aria', { number: i + 1 })
            }
          />
        )
      })}
    </div>
  )
}
