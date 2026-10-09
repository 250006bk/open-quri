import { useState } from 'react'
import { Button } from '@quri/ui/button'
import type { components } from '@quri/contracts/types'
import type { CitationSourceItem } from '@/components/ui/citation-sources'
import { ResultSummary, AnswerReviewCard } from '@/features/quiz'
import { t } from '@/i18n/messages'
import { resolveTopicName } from '@/lib/i18n'
import { useLocaleStore } from '@/stores/localeStore'
import { CitationPreviewDialog } from '../_shared/citation-preview-dialog'

// --- View model types (screen-owned, contract 非依存) ---

export interface QuizResultTopicScore {
  topic_slug: string
  names: Array<{ locale: 'ja' | 'en'; name: string }>
  correct_count: number
  total_count: number
}

type QuestionSource = components['schemas']['QuestionSource']

export interface QuizResultAnswer {
  question_id: string
  question_text: string
  topics: Array<{ slug: string; names: Array<{ locale: 'ja' | 'en'; name: string }> }>
  is_skipped: boolean
  is_correct: boolean
  answer?: string | null
  correct_answer: string
  explanation: string | null
  /** 問題の出典。省略・null は出典なし、document_id が null は元の言語版が削除された記録なし */
  source?: QuestionSource | null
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
  // §事前合意 7 反映: 受験完了後の状態を保持したまま locale 切替で再 render する
  // ため `useLocaleStore` を直接購読。
  const locale = useLocaleStore((s) => s.locale)
  const [previewSource, setPreviewSource] = useState<CitationSourceItem | null>(null)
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
              topics={answer.topics}
              isCorrect={answer.is_correct}
              userAnswer={answer.answer ?? null}
              correctAnswer={answer.correct_answer}
              explanation={answer.explanation}
              source={answer.source}
              onSourceClick={(source) => {
                // 記録なし（教材・言語版が null）の出典はカードが開く導線を出さないが、型の上でも守る
                if (source.material_id == null) return
                // 生成時に固定された教材・言語版・revision・ページを開く。表示言語では選び直さない
                setPreviewSource({
                  title: source.title,
                  excerpt: source.excerpt,
                  materialId: source.material_id,
                  documentId: source.document_id,
                  revisionId: source.revision_id,
                  pageNumber: source.page_number,
                })
              }}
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
      <CitationPreviewDialog source={previewSource} onClose={() => setPreviewSource(null)} />
    </div>
  )
}
