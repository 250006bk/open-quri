import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ContentPreviewDialog } from './content-preview-dialog'

describe('ContentPreviewDialog', () => {
  it('openAction=fullscreen のとき「全画面で見る」ボタンが表示される', () => {
    render(
      <ContentPreviewDialog
        open={true}
        onOpenChange={vi.fn()}
        title="PDF教材"
        openAction="fullscreen"
        onOpen={vi.fn()}
        onAddToContext={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: /全画面で見る/ })).toBeInTheDocument()
  })
})
