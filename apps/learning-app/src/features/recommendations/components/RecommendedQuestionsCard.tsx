import { Card, CardContent } from '@/components/ui/card'
import { ChatSuggestion, ChatSuggestions } from '@/components/ui/chat-suggestion'
import { useRecommendedQuestions } from '../hooks/useRecommendedQuestions'
import type { RecommendationScope } from '../types'

export type RecommendedQuestionsCardProps = RecommendationScope & {
  /** 質問アイテムをクリックしたときに呼ばれるコールバック。引数は質問テキスト。 */
  onSelectQuestion: (text: string) => void
}

/**
 * 推薦トピック質問カード（チャット会話画面の入力欄上に表示する）。
 *
 * PageRank ベースの推薦トピックから「{topic}とはなんですか？」テンプレ質問を最大 4 件、
 * クリック可能な pill として表示する。質問をクリックすると `onSelectQuestion` が呼ばれ、
 * チャット入力欄にテキストをセットできる。ロード中・推薦が 0 件の場合は何もレンダーしない。
 *
 * `courseSlug` / `lectureSlug`（{@link RecommendationScope}）を渡すと、そのスコープに
 * 絞った推薦を表示する。
 */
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
