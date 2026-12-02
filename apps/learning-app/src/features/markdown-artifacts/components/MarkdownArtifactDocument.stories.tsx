import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { MarkdownArtifactDocument } from './MarkdownArtifactDocument'

const workedExample = `# 二分探索のしくみ

並んだ値の中から目当ての値を探すとき、**探す範囲を毎回半分にする**方法です。

## 考え方

1. 範囲の真ん中の値と、探す値を比べる
2. 探す値のほうが大きければ右半分、小さければ左半分を次の範囲にする
3. 見つかるか、範囲が空になるまで繰り返す

## 解いてみせる例

配列 \`[1, 3, 5, 7, 9]\` で 7 を探します。

| 回 | 範囲 | 真ん中 | 比べた結果 |
| - | - | - | - |
| 1 | 1〜9 | 5 | 7 のほうが大きい |
| 2 | 7〜9 | 7 | 見つかった |

値が $n$ 個なら、比べる回数はおよそ $\\log_2 n$ 回です。

\`\`\`python
def search(values, target):
    low, high = 0, len(values) - 1
    while low <= high:
        mid = (low + high) // 2
        if values[mid] == target:
            return mid
        low, high = (mid + 1, high) if values[mid] < target else (low, mid - 1)
    return None
\`\`\`

## 確かめよう

> 値が 1,000 個あるとき、比べる回数はおよそ何回でしょう？
`

const meta = {
  title: 'Components/markdown-artifacts/MarkdownArtifactDocument',
  component: MarkdownArtifactDocument,
  args: { markdown: workedExample },
  render: (args) => (
    <div className="h-[480px] w-[480px] overflow-y-auto border border-border">
      <MarkdownArtifactDocument {...args} />
    </div>
  ),
} satisfies Meta<typeof MarkdownArtifactDocument>

export default meta
type Story = StoryObj<typeof meta>

/** AI が書いた読み物の教材。見出し・手順・表・数式・コード・確かめの問いを、チャットの回答と同じ見た目で読む */
export const 読み物の教材: Story = {}

/** 外を指す画像は読み込まず、代わりの文字を出す。原稿に埋め込んだ data: の画像だけを描く */
export const 外の画像は読み込まない: Story = {
  args: {
    markdown: '![ネットにある図](https://example.com/figure.png)\n\n図は文章と表で説明します。',
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('img')).not.toBeInTheDocument()
    await expect(canvas.getByText('ネットにある図')).toBeInTheDocument()
  },
}
