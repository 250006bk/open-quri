import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { ChatFigure } from '@/components/ui/chat-figure/chat-figure'
import { quriFigureExamples } from '@/components/ui/chat-figure/chat-figure.fixtures'

/** ChatBot の回答の中に出す図。モデルは図の種類と値（図の形式）だけを書き、見た目はアプリが決める。 */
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

/** 処理の流れや手順。番号はアプリが振り、くり返す範囲には説明を添える。 */
export const Steps: Story = {
  args: {
    figure: {
      ...quriFigureExamples.steps,
      repeat: { from: 1, to: 3, label: '変わらなくなるまでくり返す' },
    },
  },
}

/** 関数の形や変化。式から点を計算して描くので、モデルが座標を書き間違えることがない。 */
export const FunctionPlot: Story = { args: { figure: quriFigureExamples.function_plot } }

/** 発散する関数。跳びで線を切り、跳びの近くの大きな値では縦軸を広げない。 */
export const FunctionPlotWithAsymptotes: Story = {
  args: {
    figure: {
      kind: 'function_plot',
      title: 'y = 1/x と y = tan(x)',
      caption: 'y = 1/x は x = 0 で、tan(x) は x = ±π/2 で定義できず、グラフが発散する。',
      x: { label: 'x', min: -3.2, max: 3.2 },
      y: { label: 'y' },
      series: [
        { label: 'y = 1/x', expr: '1/x' },
        { label: 'y = tan(x)', expr: 'tan(x)' },
      ],
      marks: [
        { x: -1.5708, label: '−π/2' },
        { x: 0, label: 'x = 0' },
        { x: 1.5708, label: 'π/2' },
      ],
    },
  },
}

/** ベクトルの向きと長さ。縦横の目盛りを常に同じ縮尺にして、角度を正しく見せる。 */
export const Vectors: Story = {
  args: { figure: quriFigureExamples.vectors },
  play: async ({ canvas }) => {
    // 正方形の図は回答欄より狭くなるので、左に寄せずに中央に置く
    const svg = canvas.getByRole('img').getBoundingClientRect()
    const box = canvas.getByRole('figure').getBoundingClientRect()
    await expect(svg.width).toBeLessThan(box.width - 40)
    await expect(Math.abs(svg.left - box.left - (box.right - svg.right))).toBeLessThan(2)
  },
}

/** 量の比較。強調した棒だけに色を付け、ほかは控えめにする。 */
export const Bars: Story = { args: { figure: quriFigureExamples.bars } }

/** 値の幅が何桁も違う量の比較。縦の目盛りを対数にして、小さい値の棒も見えるようにする。 */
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

/** 名前が長く棒が多いとき。棒に番号を振り、名前は図の下に並べる。 */
export const BarsLongLabels: Story = { args: { figure: quriFigureExamples.bars_long_labels } }

/** 値の近い棒が多いとき。棒の上の数値が重なるので、数値は名前と並べて図の下に出す。 */
export const BarsCloseValues: Story = { args: { figure: quriFigureExamples.bars_close_values } }

/** 行列や表のマス目。注目してほしいマスを強調する。 */
export const Grid: Story = { args: { figure: quriFigureExamples.grid } }

/** 列の多い表。幅の狭い画面では、表の中で横にスクロールする。 */
export const GridWide: Story = { args: { figure: quriFigureExamples.grid_wide } }

/** 表の変形（groupby や merge）。変形の前と後の表を矢印でつないで並べる。 */
export const GridBeforeAndAfter: Story = { args: { figure: quriFigureExamples.grid_before_after } }

/** ニューロンのつながり方。2 つを並べ、線の本数でつなぎ方の差を見せる。 */
export const NeuralNetwork: Story = { args: { figure: quriFigureExamples.neural_network } }

/** 縦に積んだ箱。モデルのブロックの並びは下から上へ積み、残差などの横の流れは右側に描く。 */
export const Stack: Story = { args: { figure: quriFigureExamples.stack } }

/** 同じブロックを何回も重ねるモデル。重ねるブロックは 1 回だけ描き、左の括弧に回数を書く。 */
export const StackRepeat: Story = {
  args: {
    figure: {
      ...quriFigureExamples.stack,
      title: 'Transformer エンコーダ',
      caption: '自己注意とフィードフォワードからなる層を 6 回重ねる。',
      repeat: { from: 1, to: 4, label: '× 6' },
    },
  },
}

/** 上から下へ進む処理の流れ（direction: down）。 */
export const StackDown: Story = { args: { figure: quriFigureExamples.stack_down } }

/** 分類や決定木。条件や確率を枝のラベルに書く。 */
export const Tree: Story = { args: { figure: quriFigureExamples.tree } }

/** 「A は B を含む」という関係。子を親の箱の中に描く。 */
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

/** 点の散らばりと、回帰直線や決定境界の線。 */
export const Scatter: Story = { args: { figure: quriFigureExamples.scatter } }

/** RAG やツール呼び出しのように、誰が誰に何を渡すかを時間の順に描く。 */
export const Sequence: Story = { args: { figure: quriFigureExamples.sequence } }
