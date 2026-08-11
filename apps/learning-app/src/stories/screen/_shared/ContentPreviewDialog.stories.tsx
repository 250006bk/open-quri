import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { Button } from '@/components/ui/button'
import { ContentPreviewDialog } from '@/components/screen/_shared/content-preview-dialog'
import type { ContentPreviewDialogProps } from '@/components/screen/_shared/content-preview-dialog'

function DialogStory({
  buttonLabel = '引用元を確認',
  ...props
}: Omit<ContentPreviewDialogProps, 'open' | 'onOpenChange'> & {
  buttonLabel?: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {buttonLabel}
      </Button>
      <ContentPreviewDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  )
}

const meta = {
  title: 'Components/screen/_shared/ContentPreviewDialog',
  component: ContentPreviewDialog,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof ContentPreviewDialog>

export default meta
type Story = StoryObj<typeof meta>

// 実データ相当の長い教材ファイル名。DialogTitle の折り返し・溢れを目視確認できるようにする
const TITLE = '第1回_DL2026S_人工知能の概要とディープラーニングの意義_DL不可'

const preview = (
  <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
    PDF教材プレビュー
  </div>
)

function ExcerptBlock({ text }: { text: string }) {
  return (
    <blockquote className="max-h-32 w-full overflow-y-auto border-l-2 border-muted-foreground/30 pl-3 text-sm text-foreground">
      {text}
    </blockquote>
  )
}

/**
 * 引用元クリック時に、教材プレビューと短い引用箇所を確認できる状態。
 * @summary 短い引用箇所
 */
export const WithShortExcerpt: Story = {
  render: () => (
    <DialogStory
      title={TITLE}
      preview={preview}
      actions={<ExcerptBlock text="人工知能の概要と、社会での活用事例を説明します。" />}
    />
  ),
}

/**
 * 引用箇所が長い場合も、ダイアログ内でスクロールして確認できる状態。
 * @summary 長い引用箇所
 */
export const WithLongExcerpt: Story = {
  render: () => (
    <DialogStory
      title={TITLE}
      preview={preview}
      actions={<ExcerptBlock text={'人工知能の概要と社会での活用事例を説明します。'.repeat(20)} />}
    />
  ),
}

/**
 * 引用抜粋を持たない引用元のケース。actions を渡さないためフッターごと描画されない
 * （ChatPage で excerpt が無い citation をクリックしたときの実挙動）。
 * @summary 引用箇所なし（フッター非表示）
 */
export const WithoutExcerpt: Story = {
  render: () => <DialogStory title={TITLE} preview={preview} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: '引用元を確認' }))
    // ダイアログは portal で描画されるため document.body から探す
    const body = within(document.body)
    await expect(await body.findByText('PDF教材プレビュー')).toBeVisible()
  },
}
