import type { QuizResultData, QuizResultTopicScore } from './quiz-result-screen'

/** `answers` は既定で空。回答があるとトピック名が回答カードにも出て、test の `getByText` が一意でなくなる */
export function buildQuizResult(
  topicScores: QuizResultTopicScore[],
  options: { withSampleAnswer?: boolean } = {}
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
            elapsed_ms: 3500,
          },
        ]
      : [],
  }
}
