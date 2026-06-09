import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  QuizInsufficientQuestionsScreen,
  QuizNotFoundScreen,
  QuizSessionNotFoundScreen,
  QuizSessionAccessDeniedScreen,
} from './quiz-error-screen'

const meta = {
  title: 'Screen/QuizErrorScreen',
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj

/** 422: 出題に必要な問題数が不足している場合 */
export const InsufficientQuestions: Story = {
  render: () => <QuizInsufficientQuestionsScreen onBack={() => alert('講義に戻る')} />,
}

/** 404: 講義が存在しない場合 */
export const LectureNotFound: Story = {
  render: () => <QuizNotFoundScreen onBack={() => alert('講義一覧へ戻る')} />,
}

/** 404: 受験結果が見つからない場合（受験履歴から遷移時） */
export const SessionNotFound: Story = {
  render: () => <QuizSessionNotFoundScreen onBack={() => alert('受験履歴に戻る')} />,
}

/** 403: 他の受講生の受験結果にアクセスしようとした場合 */
export const SessionAccessDenied: Story = {
  render: () => <QuizSessionAccessDeniedScreen onBack={() => alert('受験履歴に戻る')} />,
}
