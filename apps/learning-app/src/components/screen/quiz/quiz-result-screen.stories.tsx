import type { Meta, StoryObj } from '@storybook/react-vite'

import QuizResultScreen from './quiz-result-screen'
import { buildQuizResult } from './quiz-result-screen.fixtures'

/**
 * 理解度チェックの結果画面。トピック名は `resolveTopicName`（viewer locale →
 * 他 locale → 非表示）で解決する。toolbar の Locale を切り替えると（globe アイコン）
 * トピック名の表示が追従する。
 *
 * 本 story 群はトピック名の locale 解決とフォールバックを焦点にする。
 */
const meta = {
  title: 'Screen/QuizResultScreen',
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

/**
 * 副言語登録あり。トピックが ja・en 両方を持つ場合、toolbar の Locale 切替で
 * 表示名が切り替わる（ja: 日本語名 / en: 英語名）。
 *
 * @summary 両言語登録ありのトピックは toolbar 切替で表示名が追従する
 */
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

/**
 * 片 locale 欠落のフォールバック。ja 名のみのトピックは en 表示でも ja 名、
 * en 名のみのトピックは ja 表示でも en 名にフォールバックする。どちらの Locale
 * でも slug（`model-evaluation` 等）は露出しない。
 *
 * @summary 片方の locale しか無いトピックは他 locale 名にフォールバックし slug を露出しない
 */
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

/**
 * 両 locale 欠落のトピックはスコア行ごと非表示。`names` が空のトピックは
 * `resolveTopicName` が null を返すため、スコア行を描画しない（slug は出さない）。
 * 兄弟の正常トピックは通常どおり表示される。
 *
 * @summary 両 locale 欠落のトピックはスコア行を描画しない
 */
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

const sourceTopic = [
  {
    topic_slug: 'large-language-models',
    names: [
      { locale: 'ja' as const, name: '大規模言語モデル' },
      { locale: 'en' as const, name: 'Large Language Models' },
    ],
    correct_count: 2,
    total_count: 3,
  },
]

/**
 * 問題の出典がある回答。出典のボタンから、問題生成に使った教材の言語版とページを開く。
 * 表示言語を切り替えても、開く版・ページは生成時のまま変わらない。
 *
 * @summary 問題の出典を固定された言語版・ページで開ける
 */
export const WithQuestionSource: Story = {
  args: {
    result: buildQuizResult(sourceTopic, {
      withSampleAnswer: true,
      source: {
        material_id: 'mat-1',
        document_id: 'doc-en',
        revision_id: 'rev-1',
        page_number: 3,
        title: 'Lecture slides',
        excerpt: 'Neural networks are trained with backpropagation',
      },
    }),
  },
}

/**
 * 出典の元になった言語版が削除された回答。問題と解説は残り、出典は「記録なし」と表示して
 * 削除済みの教材へ誘導しない。別の言語版へも置き換えない。
 *
 * @summary 元の言語版が削除された出典は記録なしになる
 */
export const DeletedQuestionSource: Story = {
  args: {
    result: buildQuizResult(sourceTopic, {
      withSampleAnswer: true,
      source: {
        material_id: null,
        document_id: null,
        revision_id: null,
        title: 'Lecture slides',
        excerpt: 'Neural networks are trained with backpropagation',
      },
    }),
  },
}
