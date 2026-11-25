import { Card, CardContent } from '@/components/ui/card'
import { ChatSuggestion, ChatSuggestions } from '@/components/ui/chat-suggestion'
import { useRecommendedQuestions } from '../hooks/useRecommendedQuestions'
import type { RecommendationScope } from '../types'

export type RecommendedQuestionsCardProps = RecommendationScope & {
  /** 質問アイテムをクリックしたときに呼ばれるコールバック。引数は質問テキスト。 */
  onSelectQuestion: (text: string) => void
}

/** チャット入力欄の上に推薦トピックの質問を出す。ロード中・0 件のときは何も描画しない */
export function RecommendedQuestionsCard({
  onSelectQuestion,
  courseSlug,
  lectureSlug,
}: RecommendedQuestionsCardProps) {
  const { questions, isLoading } = useRecommendedQuestions({ courseSlug, lectureSlug })

  if (isLoading) return null
  if (questions.length === 0) return null

  return (
    <Card variant="muted" className="mb-2 py-3">
      <CardContent className="px-4">
        <ChatSuggestions>
          {questions.map((question) => (
            <ChatSuggestion key={question} size="sm" onClick={() => onSelectQuestion(question)}>
              {question}
            </ChatSuggestion>
          ))}
        </ChatSuggestions>
      </CardContent>
    </Card>
  )
}
