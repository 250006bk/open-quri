import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MaterialDownloadButton } from './material-download-button'

describe('MaterialDownloadButton', () => {
  // 状態はアイコンでしか表さないので、読み上げラベルが状態を伝える唯一の非視覚チャネルになる
  it.each([
    ['順番待ち', 'queued'],
    ['準備中', 'downloading'],
    ['完了', 'done'],
    ['失敗', 'error'],
  ] as const)('%s の状態を読み上げラベルで伝える', (_label, state) => {
    const labels = {
      queued: '順番待ち',
      downloading: 'ダウンロードを準備中',
      done: 'ダウンロード済み',
      error: 'ダウンロードに失敗しました。もう一度お試しください',
    }
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

    expect(screen.getByRole('button', { name: labels[state] })).toBeInTheDocument()
  })

  it('state を渡さないと idle として扱う', () => {
    render(<MaterialDownloadButton onDownload={() => {}} />)

    expect(screen.getByRole('button', { name: 'ダウンロード' })).not.toBeDisabled()
  })

  it.each([['queued'], ['downloading']] as const)('%s のとき押せない', (state) => {
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

    expect(screen.getByRole('button')).toBeDisabled()
  })

  it.each([['idle'], ['done'], ['error']] as const)('%s のとき押せる', (state) => {
    render(<MaterialDownloadButton state={state} onDownload={() => {}} />)

    expect(screen.getByRole('button')).not.toBeDisabled()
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
})
