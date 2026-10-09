import type { QuizResultAnswer, QuizResultData, QuizResultTopicScore } from './quiz-result-screen'

/**
 * QuizResultScreen の test / story 共通フィクスチャ。`topic_scores` だけ差し替えて
 * トピック名の locale 解決・フォールバックを検証 / 展示するための最小データを組み立てる。
 *
 * `answers` は既定で空。story は AnswerReviewCard セクションも見せたいので
 * `withSampleAnswer: true` でサンプル回答 1 件を足す。test は空のまま使うことで、
 * トピック名がスコア行にのみ現れ `getByText` が一意になるようにする
 * （回答を足すと同じ名前が score 行と回答カードの 2 箇所に出て一意でなくなる）。
 */
export function buildQuizResult(
  topicScores: QuizResultTopicScore[],
  options: { withSampleAnswer?: boolean; source?: QuizResultAnswer['source'] } = {}
): QuizResultData {
  return {
    total_questions: 10,
    score: 7,
    total_elapsed_ms: 35000,
    topic_scores: topicScores,
    answers: options.withSampleAnswer
      ? [
          {
            question_id: 'q-1',
            question_text: '問題1のテキスト',
            topics: topicScores.slice(0, 1).map((t) => ({ slug: t.topic_slug, names: t.names })),
            is_skipped: false,
            is_correct: true,
            answer: 'yes',
            correct_answer: 'yes',
            explanation: '解説1',
            source: options.source,
            elapsed_ms: 3500,
          },
        ]
      : [],
  }
}
