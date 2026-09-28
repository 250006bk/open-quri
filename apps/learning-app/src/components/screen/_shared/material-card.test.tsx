import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MaterialCard } from './material-card'
import { useLocaleStore } from '@/stores/localeStore'

describe('MaterialCard', () => {
  afterEach(() => {
    useLocaleStore.setState({ locale: 'ja' })
  })

  it('タイトルをプレビューより先に表示する', () => {
    render(
      <MaterialCard title="教材タイトル" documentType="file" fileType="pdf" thumbnailUrl={null} />
    )

    const title = screen.getByText('教材タイトル')
    const preview = screen.getByRole('img', { name: 'PDF' })

    expect(title.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('PDFかつ表紙URLがある場合だけ装飾画像を遅延読み込みする', () => {
    const { container, rerender } = render(
      <MaterialCard
        title="講義スライド"
        documentType="file"
        fileType="pdf"
        thumbnailUrl="https://example.com/cover.webp"
      />
    )

    const image = container.querySelector('img')
    expect(image).toHaveAttribute('src', 'https://example.com/cover.webp')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).toHaveAttribute('alt', '')

    rerender(
      <MaterialCard
        title="演習ノート"
        documentType="file"
        fileType="ipynb"
        thumbnailUrl="https://example.com/cover.webp"
      />
    )
    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Notebook' })).toBeInTheDocument()
  })

  it.each([
    ['pdf', 'PDF'],
    ['ipynb', 'Notebook'],
    ['txt', 'テキスト'],
  ] as const)('表紙を使わない %s ファイルは種別アイコンを表示する', (fileType, label) => {
    render(
      <MaterialCard title="教材" documentType="file" fileType={fileType} thumbnailUrl={null} />
    )

    expect(screen.getByRole('img', { name: label })).toBeInTheDocument()
  })

  it('リンク教材は表紙URLがあっても外部リンクアイコンを表示する', () => {
    const { container } = render(
      <MaterialCard
        title="参考資料"
        documentType="link"
        fileType={null}
        thumbnailUrl="https://example.com/cover.webp"
      />
    )

    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: '外部リンク' })).toBeInTheDocument()
  })

  it.each([
    ['link', null, 'External link', 'LINK'],
    ['file', 'pdf', 'PDF', 'PDF'],
    ['file', 'ipynb', 'Notebook', 'NOTEBOOK'],
    ['file', 'txt', 'Text', 'TXT'],
    ['file', null, 'File', 'FILE'],
  ] as const)(
    '英語表示では %s / %s の種別ラベルを辞書の文言へ切り替える',
    (documentType, fileType, label, shortLabel) => {
      useLocaleStore.setState({ locale: 'en' })

      render(
        <MaterialCard
          title="Material"
          documentType={documentType}
          fileType={fileType}
          thumbnailUrl={null}
        />
      )

      expect(screen.getByRole('img', { name: label })).toHaveTextContent(shortLabel)
    }
  )

  it('表紙画像の失敗時はURL更新を1回だけ要求し、新しいURLも失敗したらアイコンへ戻る', () => {
    const onThumbnailError = vi.fn()
    const { container, rerender } = render(
      <MaterialCard
        title="講義スライド"
        documentType="file"
        fileType="pdf"
        thumbnailUrl="https://example.com/old.webp"
        onThumbnailError={onThumbnailError}
      />
    )

    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'PDF' })).toBeInTheDocument()
    expect(onThumbnailError).toHaveBeenCalledTimes(1)

    rerender(
      <MaterialCard
        title="講義スライド"
        documentType="file"
        fileType="pdf"
        thumbnailUrl="https://example.com/new.webp"
        onThumbnailError={onThumbnailError}
      />
    )
    const refreshedImage = container.querySelector('img')
    expect(refreshedImage).toHaveAttribute('src', 'https://example.com/new.webp')

    fireEvent.error(refreshedImage!)

    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'PDF' })).toBeInTheDocument()
    expect(onThumbnailError).toHaveBeenCalledTimes(1)
  })

  it('操作ボタンを押してもカード本体のクリックを起こさない', () => {
    const onClick = vi.fn()
    const onAction = vi.fn()
    render(
      <MaterialCard
        title="講義スライド"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
        onClick={onClick}
        actions={
          <button type="button" onClick={onAction}>
            ダウンロード
          </button>
        }
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'ダウンロード' }))

    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
  })
})
