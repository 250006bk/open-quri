import type { Meta, StoryObj } from '@storybook/react-vite'
import { CitationPreviewDialog } from './citation-preview-dialog'

const meta = {
  title: 'Components/screen/_shared/CitationPreviewDialog',
  component: CitationPreviewDialog,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { onClose: () => {} },
} satisfies Meta<typeof CitationPreviewDialog>

export default meta
type Story = StoryObj<typeof meta>

/**
 * 回答が参照した言語版を特定できない過去の引用。
 * 表示言語の版や別言語の版へ置き換えず、教材を開けない旨だけを案内する。
 * 引用の抜粋は残るので、回答の根拠は読み取れる。
 *
 * @summary 参照先の言語版を特定できない引用
 */
export const UnidentifiedDocument: Story = {
  args: {
    source: {
      title: '第1回 講義スライド',
      excerpt: 'ニューラルネットワークは誤差逆伝播法によって学習する',
      materialId: 'mat-1',
      documentId: null,
      documentLocale: null,
      revisionId: null,
      pageNumber: 12,
    },
  },
}
