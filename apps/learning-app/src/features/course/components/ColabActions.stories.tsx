import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'

import { ColabActions } from './ColabActions'

const FILE_ID = '1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'
const COLAB_URL = `https://colab.research.google.com/drive/${FILE_ID}`
const GOOGLE_DRIVE_URL = 'https://drive.google.com/drive/my-drive'

/**
 * Colab 連携済みノートブック教材の遷移導線。
 * 選択肢が「Colab で開く」1つだけのときは直置きのボタン、
 * 「Googleドライブを開く」が加わって2つになったら「...」メニューに折り込む。
 * ダイアログ内での配置は ContentPreviewDialog の story を参照。
 */
const meta = {
  title: 'Components/course/ColabActions',
  component: ColabActions,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof ColabActions>

export default meta
type Story = StoryObj<typeof meta>

/**
 * このブラウザでまだ Colab を開いていない教材の状態。
 * 選択肢が1つだけなので「...」に折り込まず、「Colab で開く」を直置きのボタンで出す。
 */
export const BeforeFirstColabOpen: Story = {
  args: {
    colabUrl: COLAB_URL,
    colabOpened: false,
  },
  play: async ({ canvas }) => {
    const colabLink = canvas.getByRole('link', { name: /Colab で開く/ })
    await expect(colabLink).toHaveAttribute('href', COLAB_URL)
    await expect(colabLink).toHaveAttribute('target', '_blank')
    await expect(canvas.queryByRole('button', { name: 'その他の選択肢' })).not.toBeInTheDocument()
  },
}

/**
 * このブラウザで一度 Colab を開いた教材を再閲覧した状態。
 * 「Googleドライブを開く」が加わって選択肢が2つになるので「...」メニューに折り込み、
 * マイドライブにコピーした自分のノートブックへのアクセスを補助する。
 */
export const AfterColabOpened: Story = {
  args: {
    colabUrl: COLAB_URL,
    colabOpened: true,
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'その他の選択肢' }))
    // メニューは portal で描画されるため document.body から探す
    const body = within(document.body)
    const colabItem = await body.findByRole('menuitem', { name: /Colab で開く/ })
    await expect(colabItem).toHaveAttribute('href', COLAB_URL)
    const googleDriveItem = body.getByRole('menuitem', { name: /Googleドライブを開く/ })
    await expect(googleDriveItem).toHaveAttribute('href', GOOGLE_DRIVE_URL)
    await expect(googleDriveItem).toHaveAttribute('target', '_blank')
  },
}
