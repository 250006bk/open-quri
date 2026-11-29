import type { Meta, StoryObj } from '@storybook/react-vite'

import QuizResultScreen from './quiz-result-screen'
import { buildQuizResult } from './quiz-result-screen.fixtures'

/** トピック名の locale 解決（viewer locale → 他 locale → 非表示）を toolbar の Locale 切替で確かめる */
const meta = {
  title: 'Screens/QuizResultScreen',
  component: QuizResultScreen,
  parameters: { layout: 'fullscreen' },
  args: {
    onRetry: () => alert('もう一度チェックする'),
    onBack: () => alert('講義に戻る'),
  },
  decorators: [
    (Story) => (
      <div className="h-screen bg-background">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof QuizResultScreen>

export default meta
type Story = StoryObj<typeof meta>

/** ja・en 両方の名前を持つトピックは、toolbar の Locale 切替で表示名が追従する */
export const BilingualTopics: Story = {
  args: {
    result: buildQuizResult(
      [
        {
          topic_slug: 'transformer-architecture',
          names: [
            { locale: 'ja', name: 'Transformerアーキテクチャ' },
            { locale: 'en', name: 'Transformer Architecture' },
          ],
          correct_count: 3,
          total_count: 4,
        },
        {
          topic_slug: 'large-language-models',
          names: [
            { locale: 'ja', name: '大規模言語モデル' },
            { locale: 'en', name: 'Large Language Models' },
          ],
          correct_count: 2,
          total_count: 3,
        },
      ],
      { withSampleAnswer: true }
    ),
  },
}

/** 片方の locale しか無いトピックは他 locale の名前にフォールバックし、slug は出さない */
export const TopicNameFallback: Story = {
  args: {
    result: buildQuizResult(
      [
        {
          topic_slug: 'model-evaluation',
          names: [{ locale: 'ja', name: 'モデル評価' }],
          correct_count: 2,
          total_count: 2,
        },
        {
          topic_slug: 'ai-safety',
          names: [{ locale: 'en', name: 'AI Safety' }],
          correct_count: 1,
          total_count: 2,
        },
      ],
      { withSampleAnswer: true }
    ),
  },
}

/** どの locale の名前も無いトピックは slug を出さず、スコア行ごと描画しない */
export const MissingTopicNameHidden: Story = {
  args: {
    result: buildQuizResult(
      [
        {
          topic_slug: 'transformer-architecture',
          names: [
            { locale: 'ja', name: 'Transformerアーキテクチャ' },
            { locale: 'en', name: 'Transformer Architecture' },
          ],
          correct_count: 3,
          total_count: 4,
        },
        {
          topic_slug: 'orphan-topic',
          names: [],
          correct_count: 0,
          total_count: 1,
        },
      ],
      { withSampleAnswer: true }
    ),
  },
}

const arabicQuestionResult = buildQuizResult([], { withSampleAnswer: true })
arabicQuestionResult.answers[0] = {
  ...arabicQuestionResult.answers[0],
  question_text: 'https://example.com مدخل إلى التعلم الآلي',
  locale: 'ar',
  topics: [],
  explanation: 'يمكن للمحول معالجة الرموز بالتوازي.',
}

/** 解答レビューでは問題文と解説に選択されたアラビア語が適用される。 */
export const ArabicQuestionReview: Story = {
  globals: { locale: 'en' },
  args: { result: arabicQuestionResult },
}
