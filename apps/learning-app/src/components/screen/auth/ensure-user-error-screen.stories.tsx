import type { Meta, StoryObj } from '@storybook/react-vite'
import { EnsureUserErrorScreen } from './ensure-user-error-screen'

const meta = {
  title: 'Screen/EnsureUserErrorScreen',
  component: EnsureUserErrorScreen,
  parameters: { layout: 'fullscreen' },
  args: {
    copied: false,
    onRetry: () => alert('再試行'),
    onCopyDetail: () => alert('エラー情報をコピー'),
  },
  tags: ['autodocs'],
} satisfies Meta<typeof EnsureUserErrorScreen>

export default meta
type Story = StoryObj<typeof meta>

/** ネットワーク / CORS による失敗 (fetch 自体が throw)。API に到達できていないケース */
export const NetworkError: Story = {
  args: { errorDetail: 'TypeError: Failed to fetch' },
}

/** API には到達したが HTTP エラー応答が返ったケース */
export const ApiError: Story = {
  args: { errorDetail: 'api 500: Internal Server Error' },
}

/** Auth0 のトークン取得に失敗したケース (consent 未付与 / Cookie ブロック等) */
export const AuthError: Story = {
  args: { errorDetail: 'auth consent_required: Consent required' },
}

/** エラー情報コピー後のフィードバック表示状態 */
export const Copied: Story = {
  args: { errorDetail: 'TypeError: Failed to fetch', copied: true },
}

/** 診断コードが取得できなかった場合 (診断ブロックは非表示) */
export const WithoutDetail: Story = {
  args: { errorDetail: null },
}
