import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, screen, userEvent } from 'storybook/test'
import { createDesktopBridge, SETUP_STATUS } from '@/stories/fixtures/desktop-bridge'
import { DesktopSetupPage } from './DesktopSetupPage'

/** デスクトップアプリを初めて起動したときの準備。Quriへのログイン、AIへの接続の順に1つずつ見せます。 */
const meta = {
  title: 'Components/desktop-setup/Setup',
  component: DesktopSetupPage,
  parameters: { layout: 'fullscreen' },
  args: { page: 'setup', bridge: createDesktopBridge(SETUP_STATUS.signedOut) },
} satisfies Meta<typeof DesktopSetupPage>

export default meta
type Story = StoryObj<typeof meta>

/** 1つめの手順。 */
export const SignInToQuri: Story = {}

/** ブラウザでの承認を待っているとき。ブラウザに出たコードと見比べられます。 */
export const WaitingForQuriSignIn: Story = {
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'ブラウザでログイン' }))
    await expect(screen.getByText(/QURI-1234 であることを確かめて/)).toBeVisible()
  },
}

/** 2つめの手順。選んだ方法の操作だけを見せます。 */
export const ConnectToAi: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.signedIn) },
}

/** 2つめの手順で、ブラウザでのサインインを待っているとき。 */
export const WaitingForChatGptSignIn: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.signedIn) },
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'ブラウザでサインイン' }))
    await expect(screen.getByRole('button', { name: 'URLをコピー' })).toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** 2つめの手順で、APIキーを選んだとき。 */
export const ConnectWithApiKey: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.signedIn) },
  play: async () => {
    await userEvent.click(await screen.findByRole('radio', { name: 'OpenAIのAPIキー' }))
    await expect(screen.getByLabelText('APIキー')).toBeVisible()
  },
}
