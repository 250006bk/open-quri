import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ContentPreviewDialog } from './content-preview-dialog'

describe('ContentPreviewDialog', () => {
  it('引用元教材のプレビューと抜粋を表示する', () => {
    render(
      <ContentPreviewDialog
        open={true}
        onOpenChange={vi.fn()}
        title="PDF教材"
        preview={<div>教材本文</div>}
        actions={<blockquote>引用箇所</blockquote>}
      />
    )

    expect(screen.getByRole('heading', { name: 'PDF教材' })).toBeInTheDocument()
    expect(screen.getByText('教材本文')).toBeInTheDocument()
    expect(screen.getByText('引用箇所')).toBeInTheDocument()
  })

  it('actions を渡さないときはフッターを描画しない', () => {
    render(
      <ContentPreviewDialog
        open={true}
        onOpenChange={vi.fn()}
        title="PDF教材"
        preview={<div>教材本文</div>}
      />
    )

    expect(screen.getByText('教材本文')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="dialog-footer"]')).not.toBeInTheDocument()
  })

  it('閉じる操作で onOpenChange(false) を通知する', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <ContentPreviewDialog
        open={true}
        onOpenChange={onOpenChange}
        title="PDF教材"
        preview={<div>教材本文</div>}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
