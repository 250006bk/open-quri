import { Badge } from '@quri/ui/badge'
import { useTranslation } from '@/i18n/messages'

export interface TopicScoreItem {
  slug: string
  name: string
  correct: number
  total: number
}

interface TopicScoreListProps {
  topics: TopicScoreItem[]
}

export default function TopicScoreList({ topics }: TopicScoreListProps) {
  const t = useTranslation()
  if (topics.length === 0) return null

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">{t('quiz_result_topic_heading')}</h3>
      <div className="space-y-2">
        {topics.map((topic) => {
          const pct = topic.total > 0 ? Math.round((topic.correct / topic.total) * 100) : 0
          return (
            <div
              key={topic.slug}
              className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2"
            >
              <Badge variant="outline" className="text-xs">
                {topic.name}
              </Badge>
              <span className="text-sm tabular-nums">
                {topic.correct}/{topic.total}{' '}
                <span className="text-secondary-foreground">({pct}%)</span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
