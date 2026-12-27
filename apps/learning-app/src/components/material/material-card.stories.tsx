import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { MaterialCard } from './material-card'
import { mockPdfCoverUrl } from '@/stories/fixtures/material-card-story-data'

const meta = {
  title: 'Components/material/MaterialCard',
  component: MaterialCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[320px] p-4">
        <Story />
      </div>
    ),
  ],
  args: {
    title: '第1回 講義スライド',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
  },
} satisfies Meta<typeof MaterialCard>

export default meta
type Story = StoryObj<typeof meta>

export const PdfWithCover: Story = {
  args: { thumbnailUrl: mockPdfCoverUrl },
}

export const PdfWithoutCover: Story = {}

export const Notebook: Story = {
  args: {
    title: '演習ノートブック',
    fileType: 'ipynb',
    thumbnailUrl: mockPdfCoverUrl,
  },
}

export const TextFile: Story = {
  args: {
    title: '授業の補足資料',
    fileType: 'txt',
  },
}

export const ExcelFile: Story = {
  args: {
    title: '演習の集計表',
    fileType: 'xlsx',
  },
}

export const WordFile: Story = {
  args: {
    title: 'レポートのひな形',
    fileType: 'docx',
  },
}

/** 説明の下に補足情報（最終更新日時など）を 2 行目として出す。 */
export const WithDetail: Story = {
  args: {
    thumbnailUrl: mockPdfCoverUrl,
    description: 'PDF',
    detail: <time dateTime="2026-12-06T14:30:00+09:00">最終更新: 2026/12/06 14:30</time>,
  },
}

export const ExternalLinkMaterial: Story = {
  args: {
    title: '参考文献一覧',
    documentType: 'link',
    fileType: null,
    thumbnailUrl: mockPdfCoverUrl,
  },
}

const onCardClick = fn()
const onDownload = fn()

/** 操作ボタンのクリックをカード本体へ伝播すると、意図しない画面遷移が起きる。 */
export const WithAction: Story = {
  args: {
    thumbnailUrl: mockPdfCoverUrl,
    onClick: onCardClick,
    actions: (
      <button type="button" aria-label="ダウンロード" onClick={onDownload}>
        保存
      </button>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'ダウンロード' }))
    await expect(onDownload).toHaveBeenCalledTimes(1)
    await expect(onCardClick).not.toHaveBeenCalled()
  },
}

/** 長い教材名を1行で表示し、ホバーやキーボードで全文を確認する。 */
export const LongJapaneseTitle: Story = {
  args: {
    ...WithAction.args,
    title: '第1回 機械学習の基礎から応用までの講義スライドと演習の補足資料',
  },
  decorators: [
    // Vitest では layout: 'centered' が効かずカードが上端に寄り Tooltip が下に反転するため、上に余白を取る
    (Story) => (
      <div className="pt-24">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, canvasElement, args }) => {
    const title = canvas.getByText(args.title)
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.hover(title)
    await expect(await page.findByRole('tooltip')).toHaveTextContent(args.title)
    const tooltip = canvasElement.ownerDocument.querySelector('[data-slot="tooltip-content"]')!
    const cardBounds = title.closest('[data-card-body]')!.getBoundingClientRect()
    const tooltipBounds = tooltip.getBoundingClientRect()
    await expect(
      Math.abs((tooltipBounds.left + tooltipBounds.right - cardBounds.left - cardBounds.right) / 2)
    ).toBeLessThan(1)
    await expect(tooltip.getBoundingClientRect().bottom).toBeLessThan(
      title.getBoundingClientRect().top
    )
    await userEvent.unhover(title)
    await waitFor(() => expect(page.queryByRole('tooltip')).not.toBeInTheDocument())
    await userEvent.click(canvas.getByRole('button', { name: 'ダウンロード' }))
    await expect(onDownload).toHaveBeenCalledTimes(1)
    await expect(onCardClick).not.toHaveBeenCalled()
    await userEvent.tab({ shift: true })
    await expect(await page.findByRole('tooltip')).toHaveTextContent(args.title)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(page.queryByRole('tooltip')).not.toBeInTheDocument())
    await userEvent.keyboard('{Enter}')
    await expect(onCardClick).toHaveBeenCalledTimes(1)
    await expect(onDownload).toHaveBeenCalledTimes(1)
  },
}

/** 英語の長い題名も、単語の区切りを含めて全文を確認できる。 */
export const LongEnglishTitle: Story = {
  args: {
    ...WithAction.args,
    title:
      'Introduction to Machine Learning: Foundations, Practical Applications and Supplementary Exercises',
  },
}

/** 空白のない長い教材名も、全文表示ではカード幅に縛られず読める。 */
export const LongUnbrokenTitle: Story = {
  args: {
    ...WithAction.args,
    title: 'MachineLearningFoundationsAndPracticalApplicationsSupplementaryExercises2026.pdf',
  },
}

/** 幅に収まる短い題名は、そのまま表示する。 */
export const ShortTitle: Story = {
  args: {
    ...WithAction.args,
    title: '教材',
  },
}
