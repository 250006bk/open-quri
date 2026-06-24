import type { Meta, StoryObj } from '@storybook/react-vite'
import RootErrorFallback from './RootErrorFallback'

const meta = {
  title: 'Components/RootErrorFallback',
  component: RootErrorFallback,
  parameters: { layout: 'fullscreen' },
  args: {
    resetErrorBoundary: () => alert('reset'),
  },
  tags: ['autodocs'],
} satisfies Meta<typeof RootErrorFallback>

export default meta
type Story = StoryObj<typeof meta>

/** render 中の想定外エラー (環境変数未設定や初期化失敗など) */
export const Default: Story = {
  args: { error: new Error('Unexpected render error') },
}

/** ネットワーク / CORS 例外がアプリ初期化中に発生したケース */
export const NetworkError: Story = {
  args: { error: new TypeError('Failed to fetch') },
}
