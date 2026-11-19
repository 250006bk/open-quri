import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatFigure } from '@/components/ui/chat-figure/chat-figure'
import { quriFigureExamples } from '@/components/ui/chat-figure/chat-figure.fixtures'

/**
 * ChatBot の回答の中に出す図。モデルは図の種類と値だけ（図の形式）を書き、見た目はアプリが決める。
 * 図の下の説明は、図が示すことを 1 文で表し、読み上げでも同じ文を使う。
 */
const meta = {
  title: 'Components/ui/ChatFigure',
  component: ChatFigure,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 560 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChatFigure>

export default meta
type Story = StoryObj<typeof meta>

/**
 * 処理の流れや手順。番号はアプリが振り、くり返す範囲には説明を添える。
 *
 * @summary 手順・処理の流れ
 */
export const Steps: Story = {
  args: {
    figure: {
      ...quriFigureExamples.steps,
      repeat: { from: 1, to: 3, label: '変わらなくなるまでくり返す' },
    },
  },
}

/**
 * 関数の形や変化。式から点を計算して描くので、モデルが座標を書き間違えることがない。
 *
 * @summary 関数の形、変化、分布
 */
export const FunctionPlot: Story = { args: { figure: quriFigureExamples.function_plot } }

/**
 * ベクトルの向きと長さ。縦横の目盛りを常に同じ縮尺にして、角度を正しく見せる。
 *
 * @summary ベクトル、図形、角度
 */
export const Vectors: Story = { args: { figure: quriFigureExamples.vectors } }

/**
 * 量の比較。強調した棒だけに色を付け、ほかは控えめにする。
 *
 * @summary 量の比較
 */
export const Bars: Story = { args: { figure: quriFigureExamples.bars } }

/**
 * 値の幅が何桁も違う量の比較。縦の目盛りを対数にして、小さい値の棒も見えるようにする。
 *
 * @summary 桁の違う量の比較
 */
export const BarsOnLogScale: Story = {
  args: {
    figure: {
      kind: 'bars',
      title: 'パラメータ数の比較（例）',
      caption: '畳み込み層のパラメータ数は、全結合層の約 700 分の 1 になる。',
      y: { label: 'パラメータ数', log: true },
      items: [
        { label: '全結合層', value: 307300, emphasis: true },
        { label: '畳み込み層', value: 448 },
      ],
    },
  },
}

/**
 * 行列や表のマス目。注目してほしいマスを強調する。
 *
 * @summary 行列のマス目、対応の強調
 */
export const Grid: Story = { args: { figure: quriFigureExamples.grid } }

/**
 * 表の変形（groupby や merge）。変形の前と後の表を矢印でつないで並べる。
 *
 * @summary 表の変形の前と後
 */
export const GridBeforeAndAfter: Story = { args: { figure: quriFigureExamples.grid_before_after } }

/**
 * ニューロンのつながり方。2 つを並べ、線の本数でつなぎ方の差を見せる。
 *
 * @summary ニューロンのつながり、重みの共有、ドロップアウト
 */
export const Network: Story = { args: { figure: quriFigureExamples.network } }

/**
 * モデルを構成するブロックの並び。残差などの横の流れは右側に描く。
 *
 * @summary Transformer、残差、U-Net のようなブロックの並び
 */
export const Layers: Story = { args: { figure: quriFigureExamples.layers } }

/**
 * 同じブロックを何回も重ねるモデル。重ねるブロックは 1 回だけ描き、左の括弧に回数を書く。
 *
 * @summary Transformer の N 層のような重ね
 */
export const StackedLayers: Story = {
  args: {
    figure: {
      ...quriFigureExamples.layers,
      title: 'Transformer エンコーダ',
      caption: '自己注意とフィードフォワードからなる層を 6 回重ねる。',
      repeat: { from: 1, to: 4, label: '× 6' },
    },
  },
}

/**
 * 分類や決定木。条件や確率を枝のラベルに書く。
 *
 * @summary 分類、決定木、確率の木
 */
export const Tree: Story = { args: { figure: quriFigureExamples.tree } }

/**
 * 「A は B を含む」という関係。子を親の箱の中に描く。
 *
 * @summary 包含関係
 */
export const NestedTree: Story = {
  args: {
    figure: {
      kind: 'tree',
      title: 'AI・機械学習・深層学習の関係',
      caption: '深層学習は機械学習の一部で、機械学習は AI の一部である。',
      style: 'nested',
      root: {
        label: 'AI',
        children: [
          { label: '機械学習', children: [{ label: '深層学習', emphasis: true }] },
          { label: 'ルールベース' },
        ],
      },
    },
  },
}

/**
 * 点の散らばりと、回帰直線や決定境界の線。
 *
 * @summary 点の散らばり、回帰直線、決定境界
 */
export const Scatter: Story = { args: { figure: quriFigureExamples.scatter } }

/**
 * RAG やツール呼び出しのように、誰が誰に何を渡すかを時間の順に描く。
 *
 * @summary やりとりの順番
 */
export const Sequence: Story = { args: { figure: quriFigureExamples.sequence } }
