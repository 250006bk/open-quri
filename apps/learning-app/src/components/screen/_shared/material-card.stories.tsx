import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { MaterialCard } from './material-card'
import { mockPdfCoverUrl } from './material-card-story-data'

const meta = {
  title: 'Components/screen/_shared/MaterialCard',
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
