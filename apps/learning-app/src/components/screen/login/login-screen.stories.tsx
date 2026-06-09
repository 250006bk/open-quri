import type { Meta, StoryObj } from '@storybook/react-vite'
import { LoginScreen } from './login-screen'

const meta = {
  title: 'Screen/LoginScreen',
  component: LoginScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof LoginScreen>

export default meta
type Story = StoryObj<typeof meta>

/** デフォルト状態 */
export const Default: Story = {
  args: {
    onLogin: () => {},
  },
}

/** ログイン処理中 */
export const Loading: Story = {
  args: {
    onLogin: () => {},
    isLoading: true,
  },
}
