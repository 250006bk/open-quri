import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, screen, userEvent } from 'storybook/test'
import {
  createDesktopBridge,
  INVALID_API_KEY,
  SETUP_STATUS,
} from '@/stories/fixtures/desktop-bridge'
import { DesktopSetupPage } from './DesktopSetupPage'

/** デスクトップアプリの設定。サイドバーの下端の、ユーザー名のメニューの「設定」で、学習の画面に重ねて開きます。 */
const meta = {
  title: 'Components/desktop-setup/Settings',
  component: DesktopSetupPage,
  parameters: { layout: 'fullscreen' },
  args: { page: 'settings', bridge: createDesktopBridge(SETUP_STATUS.chatgpt) },
} satisfies Meta<typeof DesktopSetupPage>

export default meta
type Story = StoryObj<typeof meta>

const openSection =
  (name: string): Story['play'] =>
  async () => {
    await userEvent.click(await screen.findByRole('button', { name }))
    await expect(await screen.findByRole('heading', { name, level: 2 })).toBeVisible()
  }

/** ChatGPTのプランでつないでいるとき。つないだまま、APIキーに切り替えられます。 */
export const ConnectedWithChatGpt: Story = {}

/** OpenAIのAPIキーでつないでいるとき。 */
export const ConnectedWithApiKey: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.apiKey) },
}

/** 期限切れなどで接続が無効になったとき。質問すると設定がひとりでに開き、理由を見せます。 */
export const ConnectionRejected: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.rejected) },
}

/** ブラウザでのサインインを待っているとき。違うブラウザで開いた場合のために、URLをコピーできます。 */
export const WaitingForSignIn: Story = {
  args: { bridge: createDesktopBridge(SETUP_STATUS.rejected) },
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'ブラウザでサインイン' }))
    await expect(screen.getByRole('button', { name: 'URLをコピー' })).toBeVisible()
  },
}

/** 使えないAPIキーを入れたとき。理由を入力欄のそばに出し、いまの接続は変えません。 */
export const ApiKeyRefused: Story = {
  play: async () => {
    await userEvent.type(await screen.findByLabelText('APIキー'), INVALID_API_KEY)
    await userEvent.click(screen.getByRole('button', { name: 'このキーに切り替える' }))
    await expect(await screen.findByText(/^API キーが正しくないか/)).toBeVisible()
  },
}

/** AIが答えるときに読む、手元のフォルダを選びます。 */
export const Folders: Story = { play: openSection('手元のフォルダ') }

/** 学習の画面の言語と外観を変えます。 */
export const Display: Story = { play: openSection('表示') }

/** Quriからログアウトします。 */
export const Account: Story = { play: openSection('アカウント') }

/** ウィンドウを狭くしたとき。設定の種類を上に並べ、中身の幅を保ちます。 */
export const NarrowWindow: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  play: async () => {
    const heading = await screen.findByRole('heading', { name: 'AIへの接続', level: 2 })
    const pane = heading.closest('section')?.parentElement
    await expect(window.innerWidth).toBe(375)
    await expect(pane?.scrollWidth).toBe(pane?.clientWidth)
    await expect(screen.getByLabelText('APIキー').clientWidth).toBeGreaterThan(200)
  },
}
