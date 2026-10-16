import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MaterialGrid, MaterialListCard, MaterialListItem } from './material-list-card'

const baseProps = {
  title: '第1回 講義スライド',
  documentType: 'file' as const,
  fileType: 'pdf' as const,
  thumbnailUrl: 'https://example.com/cover.png',
  description: 'PDF · 3ページ',
}

describe('MaterialListCard', () => {
  it('新レイアウト無効なら表紙も種別アイコンも出さず、タイトルと説明だけを旧カードで表示する', () => {
    const { container } = render(<MaterialListCard {...baseProps} materialCardLayout={false} />)

    expect(screen.getByText('第1回 講義スライド')).toBeInTheDocument()
    expect(screen.getByText('PDF · 3ページ')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('新レイアウト有効なら MaterialCard として表紙を表示する', () => {
    const { container } = render(<MaterialListCard {...baseProps} materialCardLayout />)

    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.com/cover.png')
  })

  it.each([false, true])(
    'materialCardLayout=%s でもクリックと actions は独立して動く',
    (layout) => {
      const onClick = vi.fn()
      const onAction = vi.fn()
      render(
        <MaterialListCard
          {...baseProps}
          materialCardLayout={layout}
          onClick={onClick}
          actions={
            <button type="button" onClick={onAction}>
              ダウンロード
            </button>
          }
        />
      )

      fireEvent.click(screen.getByRole('button', { name: /第1回 講義スライド/ }))
      fireEvent.click(screen.getByRole('button', { name: 'ダウンロード' }))

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onAction).toHaveBeenCalledTimes(1)
    }
  )
})

describe('MaterialGrid', () => {
  it('新レイアウト無効なら 2 列、有効なら 3 列', () => {
    const { rerender } = render(<MaterialGrid materialCardLayout={false}>中身</MaterialGrid>)
    expect(screen.getByText('中身')).toHaveClass('sm:grid-cols-2')

    rerender(<MaterialGrid materialCardLayout>中身</MaterialGrid>)
    expect(screen.getByText('中身')).toHaveClass('sm:grid-cols-3')
  })
})

describe('MaterialListItem の外部リンク', () => {
  it.each([false, true])(
    '新レイアウト=%sでも遷移先とリンクのクリック通知を保つ',
    (materialCardLayout) => {
      const onLinkClick = vi.fn()
      const title = '参考資料'
      const { container } = render(
        <MaterialListItem
          material={{
            ...baseProps,
            title,
            documentType: 'link',
            fileType: null,
            externalUrl: 'https://example.com/reference',
            isIndexingSkipped: false,
          }}
          materialCardLayout={materialCardLayout}
          onLinkClick={onLinkClick}
        />
      )

      const link = screen.getByRole('link', { name: title })
      expect(link).toHaveAttribute('href', 'https://example.com/reference')
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      expect(container.querySelector('a a, a button')).toBeNull()
      fireEvent.click(link)
      expect(onLinkClick).toHaveBeenCalledTimes(1)
    }
  )
})
