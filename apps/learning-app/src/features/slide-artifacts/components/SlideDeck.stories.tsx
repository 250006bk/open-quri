import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { checkSlides, measureOverflow } from '../check-slides'
import { SlideDeck } from './SlideDeck'

const sequence = JSON.stringify({
  kind: 'sequence',
  title: '注文の作成と再送',
  caption: '同じキーで再送しても、注文は 1 件のまま',
  actors: ['クライアント', '注文 API'],
  messages: [
    { from: 0, to: 1, label: '作成（キー K）' },
    { from: 1, to: 0, label: '成功：注文 42', reply: true },
    { from: 0, to: 1, label: '再送（キー K）', emphasis: true },
    { from: 1, to: 0, label: '成功：注文 42（変更なし）', reply: true },
  ],
})

const steps = JSON.stringify({
  kind: 'steps',
  title: '縮小の過程',
  caption: '失敗を保ったまま、入力を小さくしていく',
  items: [
    { label: '100：最初の反例' },
    { label: '88 → 83 → 81', detail: '失敗する候補だけを残す' },
    { label: '80：縮小した反例' },
  ],
})

const sampleDeck = `---
marp: true
theme: meridian
paginate: true
---

<!-- _class: lead -->

## 第1週｜プロパティによる仕様の記述

例を並べるのではなく、成り立つべき性質を書く。

---

<!-- header: 第1章 例と性質 -->

## 例と性質は、何を主張するか

前のスライドの問いを、加算の例で比べる。

| | 例ベーステスト | PBT |
|---|---|---|
| 主張 | \`add(1, 2)\` は \`3\` | 任意の $x$ で \`add(x, 0) == x\` |

**全称量化（universal quantification）**は「どの入力でも」を表す。

*出典: 説明のための例*

---

## 再送しても結果が変わらない

性質を、状態を持つ API に当てはめる。

\`\`\`quri-figure
${sequence}
\`\`\`

*出典: 説明のための例*

---

## 縮小は失敗を保って入力を単純にする

\`\`\`quri-figure
${steps}
\`\`\`

*出典: 説明のための例*
`

const meta = {
  title: 'Features/slides/SlideDeck',
  component: SlideDeck,
  args: { markdown: sampleDeck, slideIndex: 0, onSlideIndexChange: () => {} },
  render: function Render(args) {
    const [index, setIndex] = useState(args.slideIndex)
    return (
      <div className="w-[640px]">
        <SlideDeck {...args} slideIndex={index} onSlideIndexChange={setIndex} />
      </div>
    )
  },
} satisfies Meta<typeof SlideDeck>

export default meta
type Story = StoryObj<typeof meta>

export const 表紙: Story = {}

export const 表と太字: Story = { args: { slideIndex: 1 } }

export const シーケンス図: Story = {
  args: { slideIndex: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('注文の作成と再送')).toBeVisible()
  },
}

export const ステップ図: Story = {
  args: { slideIndex: 3 },
  play: async ({ canvasElement }) => {
    // 図の中の手順の番号は図が描くので、スライドのリストの印を付けない
    const canvas = within(canvasElement)
    const list = (await canvas.findByText('80：縮小した反例')).closest('ol, ul') as HTMLElement
    await expect(getComputedStyle(list).listStyleType).toBe('none')
  },
}

const longList = Array.from(
  { length: 16 },
  (_, i) => `- 項目 ${i + 1}：一行に収まる長さの説明です`
).join('\n')
const longCode = `\`\`\`python\ndef ${'a'.repeat(140)}():\n    pass\n\`\`\``

export const はみ出しの検査: Story = {
  args: {
    markdown: `---\nmarp: true\ntheme: meridian\n---\n\n## 収まる\n\n短い本文\n\n---\n\n## 縦にはみ出す\n\n${longList}\n\n---\n\n## 横にはみ出す\n\n${longCode}\n`,
  },
  play: async ({ args }) => {
    // 表示と同じ部品で描いて測るので、実際のブラウザでだけ確かめられる
    const report = await checkSlides(args.markdown)
    await expect(report.overflowing).toEqual([2, 3])
  },
}

export const 箇条書き: Story = {
  args: {
    markdown: `---\nmarp: true\ntheme: meridian\n---\n\n## 箇条書き\n\n- 印の付く項目\n- もう一つ\n\n1. 番号の付く項目\n2. もう一つ\n`,
  },
  play: async ({ canvasElement }) => {
    // アプリの CSS（Tailwind の初期化）がリストの印を消すので、テーマで付け直していることを確かめる
    const canvas = within(canvasElement)
    const bullet = (await canvas.findByText('印の付く項目')).closest('ul') as HTMLElement
    const numbered = (await canvas.findByText('番号の付く項目')).closest('ol') as HTMLElement
    await expect(getComputedStyle(bullet).listStyleType).toBe('disc')
    await expect(getComputedStyle(numbered).listStyleType).toBe('decimal')
  },
}

const clippedPlot = JSON.stringify({
  kind: 'function_plot',
  title: '範囲の外まで続く線',
  caption: '軸の範囲の外の部分は切り取って描く',
  y: { min: 0, max: 1 },
  data: [
    {
      label: 'a',
      points: [
        [0, -100],
        [1, 0],
      ],
    },
  ],
})

export const 切り取られた図はみ出しに数えない: Story = {
  args: {
    markdown: `---\nmarp: true\ntheme: meridian\n---\n\n## 図\n\n\`\`\`quri-figure\n${clippedPlot}\n\`\`\`\n`,
  },
  play: async ({ args }) => {
    // 図の中で切り取られて見えない部分は、表示ではスライドからはみ出さない
    const report = await checkSlides(args.markdown)
    await expect(report.overflowing).toEqual([])
  },
}

const longAxisLabel = JSON.stringify({
  kind: 'bars',
  title: '縦軸の名前が長すぎる棒グラフ',
  caption: '縦軸の名前は折り返さずに縦に描く',
  y: { label: 'とても長い縦軸の名前'.repeat(8) },
  items: [
    { label: 'A', value: 1 },
    { label: 'B', value: 2 },
  ],
})

export const 図の中でも切り取られない文字のはみ出しは数える: Story = {
  args: {
    markdown: `---\nmarp: true\ntheme: meridian\n---\n\n## 図\n\n\`\`\`quri-figure\n${longAxisLabel}\n\`\`\`\n`,
  },
  play: async ({ args }) => {
    // 図の枠は文字を切り取らないので、縦に長い軸の名前はスライドの下端を越えて見える
    const report = await checkSlides(args.markdown)
    await expect(report.overflowing).toEqual([1])
  },
}

function slideWith(childStyle: string): HTMLElement {
  const section = document.createElement('section')
  section.style.cssText =
    'position:absolute;left:200px;top:200px;width:400px;height:300px;padding:20px;box-sizing:border-box'
  const child = document.createElement('div')
  child.style.cssText = `height:20px;${childStyle}`
  section.append(child)
  document.body.append(section)
  return section
}

export const 左と上へのはみ出しも数える: Story = {
  play: async () => {
    // 長い補助線の名前などは右端を揃えて左へ伸びるので、右と下が収まっていても左や上で欠ける
    const sections = [
      slideWith('width:100px'),
      slideWith('width:100px;margin-left:-80px'),
      slideWith('width:100px;margin-top:-80px'),
    ]
    try {
      await expect(sections.map((section) => measureOverflow(section))).toEqual([false, true, true])
    } finally {
      for (const section of sections) section.remove()
    }
  },
}

const twoSteps = JSON.stringify({
  kind: 'steps',
  title: '短い二つの手順',
  caption: '右から左の言語の画面でも、表示と同じ向きで測る',
  items: [
    { label: '読む', detail: '原稿を読む。' },
    { label: '直す', detail: '一部を直す。' },
  ],
})

export const 右から左の言語の画面でも表示と同じ向きで測る: Story = {
  args: {
    markdown: `---\nmarp: true\ntheme: meridian\n---\n\n## 図\n\n\`\`\`quri-figure\n${twoSteps}\n\`\`\`\n`,
  },
  play: async ({ args }) => {
    // 表示は dir="ltr" の中で描くので、画面全体が右から左でも、検査で図が右に寄ってはみ出しと数えない
    const previous = document.documentElement.dir
    document.documentElement.dir = 'rtl'
    try {
      const report = await checkSlides(args.markdown)
      await expect(report.overflowing).toEqual([])
    } finally {
      document.documentElement.dir = previous
    }
  },
}

export const 右から左の言語の画面: Story = {
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    // 縮小の基準（左上）とスライドの置き場所がずれると、枠の外へ出て見えなくなる
    const canvas = within(canvasElement)
    const heading = await canvas.findByRole('heading', {
      name: '第1週｜プロパティによる仕様の記述',
    })
    const frame = heading.closest('.overflow-hidden') as HTMLElement
    const frameBox = frame.getBoundingClientRect()
    const headingBox = heading.getBoundingClientRect()
    await expect(headingBox.left).toBeGreaterThanOrEqual(frameBox.left)
    await expect(headingBox.right).toBeLessThanOrEqual(frameBox.right)
  },
}

export const ダークモードの画面: Story = {
  args: { slideIndex: 2 },
  decorators: [
    (Story) => (
      <div className="dark">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    // 図の地は明るいので、アプリがダークモードでも図の文字の色は明るい地に合わせる
    const canvas = within(canvasElement)
    const title = await canvas.findByText('注文の作成と再送')
    const color = getComputedStyle(title.closest('figure') as HTMLElement).getPropertyValue(
      '--foreground'
    )
    await expect(color.replaceAll(' ', '')).toContain('oklch(000')
  },
}
