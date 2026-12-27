import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { MaterialCard, type MaterialFileType } from './material-card'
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
    ['file', 'xlsx', 'Excel', 'XLSX'],
    ['file', 'docx', 'Word', 'DOCX'],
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

  it('契約にない形式のファイルは「FILE」と表示する', () => {
    // API が先に新しい形式を返し始めた状態。契約の型には書けないため、型を外して渡す
    const unknownFileType = 'pptx' as unknown as MaterialFileType
    render(
      <MaterialCard
        title="発表資料"
        documentType="file"
        fileType={unknownFileType}
        thumbnailUrl={null}
      />
    )

    expect(screen.getByRole('img', { name: 'ファイル' })).toHaveTextContent('FILE')
  })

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

describe('MaterialCard の題名ツールチップ', () => {
  let availableWidth: number
  let textWidth: number
  let resize: () => void
  const observers = new Set<ResizeObserver>()

  beforeEach(() => {
    availableWidth = 200
    textWidth = 400
    observers.clear()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private callback: ResizeObserverCallback
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback
          observers.add(this as unknown as ResizeObserver)
        }
        observe(element: HTMLElement) {
          if (!element.closest('[data-card-body]')) return
          resize = () => {
            for (const observer of observers) {
              ;(observer as unknown as { callback: ResizeObserverCallback }).callback([], observer)
            }
          }
          Object.defineProperties(element, {
            clientWidth: { configurable: true, get: () => availableWidth },
            scrollWidth: { configurable: true, get: () => textWidth },
          })
          resize()
        }
        unobserve() {}
        disconnect() {
          observers.delete(this as unknown as ResizeObserver)
        }
      }
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('省略された題名のホバーで全文をカードの外に表示し、離れると閉じる', async () => {
    const user = userEvent.setup()
    const title = '第1回 機械学習の基礎から応用までの講義スライド'
    render(<MaterialCard title={title} documentType="file" fileType="pdf" thumbnailUrl={null} />)

    const trigger = screen.getByText(title)
    await user.hover(trigger)

    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent(title)
    expect(trigger.closest('[data-card-body]')).not.toContainElement(tooltip)

    await user.unhover(trigger)
    await user.pointer({ target: document.body, coords: { clientX: 500, clientY: 500 } })
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })

  it.each([100, 200])(
    '表示幅に収まる題名はツールチップや追加のフォーカス先を持たない（幅 %s）',
    async (width) => {
      textWidth = width
      const user = userEvent.setup()
      render(
        <MaterialCard title="短い教材名" documentType="file" fileType="pdf" thumbnailUrl={null} />
      )

      const title = screen.getByText('短い教材名')
      await user.hover(title)
      expect(title).not.toHaveAttribute('tabindex', '0')
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    }
  )

  it('カードのキーボードフォーカスで全文を表示し、Escape・教材閲覧・ダウンロードを維持する', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const onDownload = vi.fn()
    const title = 'Introduction to Machine Learning and Its Applications'
    const { container } = render(
      <MaterialCard
        title={title}
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
        onClick={onClick}
        actions={
          <button type="button" onClick={onDownload}>
            ダウンロード
          </button>
        }
      />
    )

    await user.tab()
    expect(screen.getByRole('button', { name: `${title} PDF` })).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent(title)
    expect(container.querySelector('button button')).toBeNull()
    expect(
      within(screen.getByRole('button', { name: `${title} PDF` })).getByText(title)
    ).not.toHaveAttribute('tabindex', '0')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(1)
    await user.tab()
    expect(screen.getByRole('button', { name: 'ダウンロード' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onDownload).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('外部リンク自身のフォーカスで全文を表示し、新規タブの遷移先を保つ', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const title = 'Attention Is All You Need and Supplementary References'
    const { container } = render(
      <MaterialCard
        title={title}
        documentType="link"
        fileType={null}
        thumbnailUrl={null}
        href="https://example.com/material"
        onClick={onClick}
      />
    )

    const link = screen.getByRole('link', { name: title })
    expect(link).toHaveAttribute('href', 'https://example.com/material')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(container.querySelector('a [tabindex="0"]')).toBeNull()
    await user.tab()
    expect(link).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent(title)
    await user.keyboard('{Escape}')
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('タッチでは全文表示を起こさず、カードを通常どおり開く', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <MaterialCard
        title="長い教材名のタッチ操作"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
        onClick={onClick}
      />
    )

    await user.pointer({ keys: '[TouchA>]', target: screen.getByText('長い教材名のタッチ操作') })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.pointer({ keys: '[/TouchA]' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('クリック操作がないカードも省略題名へキーボードでフォーカスできる', async () => {
    const user = userEvent.setup()
    render(
      <MaterialCard
        title="LongMaterialTitleWithoutSpaces"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
      />
    )

    const title = screen.getByText('LongMaterialTitleWithoutSpaces')
    await user.tab()
    expect(title).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('LongMaterialTitleWithoutSpaces')
    await user.tab()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('幅が収まる間にホバーを終えた題名は、再び省略されても勝手に開かない', () => {
    vi.useFakeTimers()
    textWidth = 100
    render(
      <MaterialCard
        title="幅で省略が変わる教材名"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
      />
    )
    const title = screen.getByText('幅で省略が変わる教材名')

    fireEvent.pointerMove(title, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(250))
    fireEvent.pointerOut(title)
    textWidth = 400
    act(() => resize())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    fireEvent.pointerMove(title, { pointerType: 'mouse' })
    act(() => vi.advanceTimersByTime(250))
    expect(screen.getByRole('tooltip')).toHaveTextContent('幅で省略が変わる教材名')
    availableWidth = 500
    act(() => resize())
    fireEvent.pointerOut(title)
    availableWidth = 200
    act(() => resize())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('幅と題名の変更で省略を再判定し、監視を解除する', async () => {
    const user = userEvent.setup()
    const props = { documentType: 'file' as const, fileType: 'pdf' as const, thumbnailUrl: null }
    const { rerender, unmount } = render(<MaterialCard {...props} title="長い題名" />)
    await user.hover(screen.getByText('長い題名'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('長い題名')

    availableWidth = 500
    act(() => resize())
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    textWidth = 600
    rerender(<MaterialCard {...props} title="変更後のさらに長い題名" />)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('変更後のさらに長い題名')

    unmount()
    expect(observers.size).toBe(0)
  })
})

describe('MaterialCard の注意事項', () => {
  const notice = 'この資料に対する質問は現在サポートされていません'

  it('注意事項をホバー・フォーカスで表示し、Escapeで閉じる', async () => {
    const user = userEvent.setup()
    render(
      <MaterialCard
        title="教材"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
        notice={notice}
      />
    )

    const info = screen.getByRole('button', { name: '資料の警告' })
    expect(screen.queryByText(notice)).not.toBeInTheDocument()
    await user.hover(info)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(notice)
    await user.unhover(info)
    await user.pointer({ target: document.body, coords: { clientX: 500, clientY: 500 } })
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    await user.tab()
    expect(info).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent(notice)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('タップで注意事項を開き、外側で閉じても教材閲覧とダウンロードを独立して保つ', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const onDownload = vi.fn()
    const { container } = render(
      <MaterialCard
        title="教材"
        documentType="file"
        fileType="pdf"
        thumbnailUrl={null}
        notice={notice}
        onClick={onClick}
        actions={<button onClick={onDownload}>ダウンロード</button>}
      />
    )

    const info = screen.getByRole('button', { name: '資料の警告' })
    await user.pointer([{ keys: '[TouchA>]', target: info }, { keys: '[/TouchA]' }])
    expect(await screen.findByRole('tooltip')).toHaveTextContent(notice)
    expect(onClick).not.toHaveBeenCalled()
    expect(onDownload).not.toHaveBeenCalled()
    expect(container.querySelector('button button')).toBeNull()
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    await user.pointer([{ keys: '[TouchA>]', target: info }, { keys: '[/TouchA]' }])
    expect(await screen.findByRole('tooltip')).toHaveTextContent(notice)
    await user.click(screen.getByRole('button', { name: 'ダウンロード' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(onDownload).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: /教材 PDF/ }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('注意事項がなければ警告ボタンを表示しない', () => {
    render(<MaterialCard title="教材" documentType="file" fileType="pdf" thumbnailUrl={null} />)
    expect(screen.queryByRole('button', { name: '資料の警告' })).not.toBeInTheDocument()
  })
})
