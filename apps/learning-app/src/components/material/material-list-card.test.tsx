import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useLocaleStore } from '@/stores/localeStore'
import { MaterialListCard, MaterialListItem } from './material-list-card'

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

describe('MaterialListItem の最終更新日時', () => {
  const revisedAt = '2026-12-06T14:30:00+09:00'
  const material = { ...baseProps, externalUrl: null, isIndexingSkipped: false }

  it.each([false, true])(
    '新レイアウト=%sでも displayedRevisedAt があれば time 要素に ISO 文字列と文言を表示する',
    (materialCardLayout) => {
      const { container } = render(
        <MaterialListItem
          material={{ ...material, displayedRevisedAt: revisedAt }}
          materialCardLayout={materialCardLayout}
        />
      )

      const time = container.querySelector('time')
      expect(time).toHaveAttribute('datetime', revisedAt)
      expect(time).toHaveTextContent('最終更新: ')
    }
  )

  it('日時は、ラベルと日付の間、日付と時刻の間の 2 か所だけで折り返せる', () => {
    const previousLocale = useLocaleStore.getState().locale
    useLocaleStore.setState({ locale: 'en' })
    try {
      const { container } = render(
        <MaterialListItem
          material={{ ...material, displayedRevisedAt: '2026-12-06T14:30:00' }}
          materialCardLayout
        />
      )

      // 通常の空白だけが折り返せる位置。日付の中と時刻の中は NBSP でつなぐ
      expect(container.querySelector('time')?.textContent?.split(' ')).toEqual([
        'Updated',
        expect.stringMatching(/^Dec.6,.2026,$/),
        expect.stringMatching(/^2:30.PM$/),
      ])
    } finally {
      useLocaleStore.setState({ locale: previousLocale })
    }
  })

  it.each([false, true])(
    '新レイアウト=%sでも displayedRevisedAt が無ければ time 要素を出さない',
    (materialCardLayout) => {
      const { container } = render(
        <MaterialListItem material={material} materialCardLayout={materialCardLayout} />
      )

      expect(container.querySelector('time')).toBeNull()
    }
  )

  const linkMaterial = {
    ...material,
    documentType: 'link' as const,
    fileType: null,
    externalUrl: 'https://example.com/reference',
  }

  it.each([false, true])(
    '新レイアウト=%sでも、外部リンクの教材は日時をリンクの説明として伝える',
    (materialCardLayout) => {
      render(
        <MaterialListItem
          material={{ ...linkMaterial, displayedRevisedAt: revisedAt }}
          materialCardLayout={materialCardLayout}
        />
      )

      // リンクは aria-label で題名だけが名前になり、中の日時は読み上げられないため、説明で伝える
      expect(screen.getByRole('link', { name: linkMaterial.title })).toHaveAccessibleDescription(
        /最終更新/
      )
    }
  )

  it.each([false, true])(
    '新レイアウト=%sでも、日時の無い外部リンクの教材には説明の参照を付けない',
    (materialCardLayout) => {
      render(<MaterialListItem material={linkMaterial} materialCardLayout={materialCardLayout} />)

      expect(screen.getByRole('link', { name: linkMaterial.title })).not.toHaveAttribute(
        'aria-describedby'
      )
    }
  )
})
