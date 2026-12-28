import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { LeaveNotesDialog } from './LeaveNotesDialog'

/** 保存できていない付箋を残したまま教材閲覧ページを閉じようとしたときの確認。「移動する」を選んだときだけ前の画面へ戻る */
const meta = {
  title: 'Components/annotations/LeaveNotesDialog',
  component: LeaveNotesDialog,
  parameters: { layout: 'fullscreen' },
  args: { open: true, onStay: fn(), onLeave: fn() },
} satisfies Meta<typeof LeaveNotesDialog>

export default meta
type Story = StoryObj<typeof meta>

/** 通信が切れているとき、またはサーバーが保存を受け付けなかったときに、教材を閉じようとした場合。「とどまる」を選べば付箋の入力は残る */
export const Default: Story = {}
