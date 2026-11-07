import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MaterialDownloadButton } from './material-download-button'

describe('MaterialDownloadButton', () => {
  // 状態はアイコンでしか表さないので、読み上げラベルが状態を伝える唯一の非視覚チャネルになる
  it.each([
    ['順番待ち', 'queued'],
    ['準備中', 'downloading'],
    ['開始済み', 'started'],
    ['失敗', 'error'],
  ] as const)('%s の状態を読み上げラベルで伝える', (_label, state) => {
    const labels = {
      queued: '順番待ち',
      downloading: 'ダウンロードを準備中',
      started: 'ダウンロードを開始しました',
      error: 'ダウンロードに失敗しました。もう一度お試しください',
    }
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

    expect(screen.getByRole('button', { name: labels[state] })).toBeInTheDocument()
  })

  // 保存を起動したあと、実際にファイルが保存されたかはブラウザの管轄で観測できない。
  // 観測できないことを「済み」と断定すると、保存されていないのに完了を伝えてしまう
  it('保存を起動しただけの状態で「完了」を主張しない', () => {
    render(<MaterialDownloadButton state="started" onDownload={() => {}} />)

    const label = screen.getByRole('button').getAttribute('aria-label') ?? ''
    expect(label).toContain('開始')
    expect(label).not.toContain('済み')
    expect(label).not.toContain('完了')
  })

  it('state を渡さないと idle として扱う', () => {
    render(<MaterialDownloadButton onDownload={() => {}} />)

    expect(screen.getByRole('button', { name: 'ダウンロード' })).not.toBeDisabled()
  })

  // disabled 属性にすると、押した瞬間にキーボード focus が body へ落ちて戻らない
  // （実ブラウザで実測）。aria-disabled + クリック無視で「押せない」を表現し、
  // focus 位置を保つ
  it.each([['queued'], ['downloading']] as const)(
    '%s のとき aria-disabled で押せないことを伝え、focus は奪わない',
    (state) => {
      render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).not.toBeDisabled()
      act(() => button.focus())
      expect(button).toHaveFocus()
    }
  )

  it.each([['idle'], ['started'], ['error']] as const)('%s のとき押せる', (state) => {
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

    const button = screen.getByRole('button')
    expect(button).not.toBeDisabled()
    expect(button).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('押すと onDownload が呼ばれる', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="idle" onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button', { name: 'ダウンロード' }))

    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('失敗した状態でも押して再試行できる', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="error" onDownload={onDownload} />)

    fireEvent.click(
      screen.getByRole('button', { name: 'ダウンロードに失敗しました。もう一度お試しください' })
    )

    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('処理中は押しても onDownload を呼ばない', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="downloading" onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button', { name: 'ダウンロードを準備中' }))

    expect(onDownload).not.toHaveBeenCalled()
  })

  // aria-disabled 化で busy 中もフォーカス可能になったため、focus したまま
  // キーボードで活性化する経路が新しくできた。ここも無反応であることを固定する
  it('処理中は focus したまま Enter / Space を押しても onDownload を呼ばない', async () => {
    const user = userEvent.setup()
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="downloading" onDownload={onDownload} />)

    act(() => screen.getByRole('button').focus())
    await user.keyboard('{Enter}')
    await user.keyboard(' ')

    expect(onDownload).not.toHaveBeenCalled()
  })

  it.each(['idle', 'started', 'error'] as const)(
    '一括対象の %s 状態では操作できない理由を伝え、追加操作を受け付けない',
    async (state) => {
      const user = userEvent.setup()
      const onDownload = vi.fn()
      render(<MaterialDownloadButton state={state} includedInArchive onDownload={onDownload} />)

      const button = screen.getByRole('button', {
        name:
          state === 'started' ? 'ダウンロードを開始しました' : '一括ダウンロードに含まれています',
      })
      expect(button).toHaveAttribute('aria-disabled', 'true')
      await user.hover(button)
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        '一括ダウンロードに含まれています'
      )
      await user.click(button)
      await user.keyboard('{Enter} ')
      expect(onDownload).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['downloading', 'ダウンロードを準備中'],
    ['queued', '順番待ち'],
    ['started', 'ダウンロードを開始しました'],
  ] as const)(
    '一括対象でも個別の %s 状態を保ち、フォーカスで操作不可の理由を伝える',
    async (state, label) => {
      render(<MaterialDownloadButton state={state} includedInArchive onDownload={() => {}} />)
      const button = screen.getByRole('button', { name: label })
      expect(button).toHaveAttribute('aria-disabled', 'true')
      act(() => button.focus())
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        '一括ダウンロードに含まれています'
      )
      expect(button).toHaveAccessibleDescription('一括ダウンロードに含まれています')
    }
  )

  it('一括保存の開始と終了で個別ボタンのフォーカスを保つ', () => {
    const onDownload = vi.fn()
    const { rerender } = render(<MaterialDownloadButton onDownload={onDownload} />)
    const button = screen.getByRole('button')
    act(() => button.focus())

    rerender(<MaterialDownloadButton includedInArchive onDownload={onDownload} />)
    expect(button).toHaveFocus()

    rerender(<MaterialDownloadButton onDownload={onDownload} />)
    expect(button).toHaveFocus()
  })

  // 失敗の理由はホバーで伝える（クリックは従来どおり再試行）
  it.each([
    [
      'unavailable',
      'この資料は現在ダウンロードできません（配布停止または削除された可能性があります）',
    ],
    ['network', '通信に失敗しました。もう一度押すと再試行します'],
  ] as const)('失敗時にホバーすると理由（%s）を表示する', async (reason, text) => {
    const user = userEvent.setup()
    render(<MaterialDownloadButton state="error" errorReason={reason} onDownload={() => {}} />)

    await user.hover(screen.getByRole('button'))

    expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
  })

  it('失敗時に理由が未指定でも、汎用の失敗文言をホバーで表示する', async () => {
    const user = userEvent.setup()
    render(<MaterialDownloadButton state="error" onDownload={() => {}} />)

    await user.hover(screen.getByRole('button'))

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'ダウンロードに失敗しました。もう一度お試しください'
    )
  })

  it('失敗以外の状態ではツールチップを出さない', async () => {
    const user = userEvent.setup()
    render(<MaterialDownloadButton state="idle" onDownload={() => {}} />)

    await user.hover(screen.getByRole('button'))

    // 200ms の表示ディレイを跨いでも出ないことを確認する
    await act(async () => new Promise((r) => setTimeout(r, 350)))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
