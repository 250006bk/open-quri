import type { Meta, StoryObj } from '@storybook/react-vite'
import ErrorDiagnostic from './ErrorDiagnostic'

const meta = {
  title: 'Components/ErrorDiagnostic',
  component: ErrorDiagnostic,
  parameters: { layout: 'centered' },
  // 実際のエラーカード内 (max-w-sm) と同じ幅に収めて見え方を確認する
  decorators: [
    (Story) => (
      <div className="w-full max-w-sm">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof ErrorDiagnostic>

export default meta
type Story = StoryObj<typeof meta>

/** ネットワーク / CORS の例外 (API 未到達) */
export const NetworkError: Story = {
  args: { errorDetail: 'TypeError: Failed to fetch' },
}

/** API に到達し HTTP エラー応答が返ったケース */
export const ApiError: Story = {
  args: { errorDetail: 'api 500: Internal Server Error' },
}

/** Auth0 のトークン取得 / 認証コールバック失敗 */
export const AuthError: Story = {
  args: { errorDetail: 'auth consent_required: Consent required' },
}

/** 診断コードが無い場合は何も描画しない */
export const Empty: Story = {
  args: { errorDetail: null },
}
