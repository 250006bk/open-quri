import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MaterialDownloadButton } from './material-download-button'
import type { MaterialDownloadState } from '@/features/course'

/**
 * このボタンは状態をアイコンの見た目でしか表さないため、
 * 読み上げラベルが状態を伝える唯一の非視覚チャネルになる。
 * アイコンの正体や色クラスは Storybook が正なのでここでは確かめない。
 */
describe('MaterialDownloadButton', () => {
  it.each([
    ['idle', 'ダウンロード'],
    ['queued', '順番待ち'],
    ['downloading', 'ダウンロードを準備中'],
    ['done', 'ダウンロード済み'],
    ['error', 'ダウンロードに失敗しました。もう一度お試しください'],
  ] as [MaterialDownloadState, string][])('%s の状態を読み上げラベルで伝える', (state, label) => {
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })

  it.each([
    ['queued', true],
    ['downloading', true],
    ['idle', false],
    ['done', false],
    ['error', false],
  ] as [MaterialDownloadState, boolean][])(
    '%s のとき押下可否が %s になる',
    (state, shouldBeDisabled) => {
      render(<MaterialDownloadButton state={state} onDownload={() => {}} />)
      const button = screen.getByRole('button')
      if (shouldBeDisabled) {
        expect(button).toBeDisabled()
      } else {
        expect(button).toBeEnabled()
      }
    }
  )

  it('state を渡さないと idle として扱う', () => {
    render(<MaterialDownloadButton onDownload={() => {}} />)
    expect(screen.getByRole('button', { name: 'ダウンロード' })).toBeEnabled()
  })

  it('押すと onDownload が呼ばれる', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="idle" onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button'))

    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('失敗した状態でも押して再試行できる', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="error" onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button'))

    expect(onDownload).toHaveBeenCalledTimes(1)
  })

  it('処理中は押しても onDownload を呼ばない', () => {
    const onDownload = vi.fn()
    render(<MaterialDownloadButton state="downloading" onDownload={onDownload} />)

    fireEvent.click(screen.getByRole('button'))

    expect(onDownload).not.toHaveBeenCalled()
  })
})
