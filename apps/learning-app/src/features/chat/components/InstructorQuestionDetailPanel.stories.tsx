import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import {
  InstructorQuestionDetailPanel,
  type InstructorQuestionDetailItem,
} from './InstructorQuestionDetailPanel'

const ANSWERED: InstructorQuestionDetailItem = {
  id: 'esc-1',
  status: 'answered',
  scopeLabel: 'LLM講座 2026 Spring / 第3回',
  question: 'Attention機構について教えてください',
  answer: `良い質問ですね。AI の説明に補足します。

QK^T を √d_k で割るのは、次元 d_k が大きいほど内積の分散が大きくなり、softmax が極端に尖って勾配が消えやすくなるためです。スケーリングで分散を 1 程度に保ち、学習を安定させています。

講義スライド p.12 の数値例も併せて確認してみてください。`,
}

const WAITING: InstructorQuestionDetailItem = {
  id: 'esc-2',
  status: 'open',
  scopeLabel: 'LLM講座 2026 Spring / 第5回',
  question: '誤差逆伝播の導出がよく分かりません',
}

/**
 * 講師とのやりとり（質問・回答）の詳細パネル。タイムラインにはステータス行だけを置き、本体は
 * このパネルに分離する。lg+ ではスレッドの右に並ぶ非モーダルのインライン側パネル（スレッドを覆わず
 * 文脈を見ながら読める）、<lg では横に並べる余地がないため overlay として上に重ねる。
 */
const meta = {
  title: 'Chat/InstructorQuestionDetailPanel',
  component: InstructorQuestionDetailPanel,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof InstructorQuestionDetailPanel>

export default meta
type Story = StoryObj<typeof meta>

/** スレッド右に並ぶ様子を再現するハーネス（左にダミーの本文領域、右にパネル）。 */
function Harness({ detail }: { detail: InstructorQuestionDetailItem }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="flex h-screen bg-background">
      <div className="flex flex-1 items-center justify-center">
        <p className="text-sm text-muted-foreground">スレッド本体（左カラム）</p>
      </div>
      <InstructorQuestionDetailPanel open={open} onOpenChange={setOpen} detail={detail} />
    </div>
  )
}

/** 回答済み: 講師の回答（Markdown）を表示する。lg+ ではスレッドの右に並ぶインライン側パネル。 */
export const Answered: Story = {
  render: () => <Harness detail={ANSWERED} />,
}

/** 回答待ち: まだ回答が来ていない。回答欄は点線のプレースホルダを出す。 */
export const Waiting: Story = {
  render: () => <Harness detail={WAITING} />,
}

/**
 * モバイル幅（iPhone SE）: 横に並べる余地がないため overlay（上に重なる）として表示する。
 * Canvas + viewport ツールバーで iPhone 幅にして確認する（autodocs はデスクトップ幅で描画されるため
 * overlay 化は再現しない）。
 *
 * @summary <lg で overlay 化する挙動の確認用（iPhone 幅）
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <Harness detail={ANSWERED} />,
}
