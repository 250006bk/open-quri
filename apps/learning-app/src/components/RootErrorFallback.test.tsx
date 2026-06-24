import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import RootErrorFallback from './RootErrorFallback'

describe('RootErrorFallback', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('想定外エラーの診断コードと再読み込みボタンを表示する', () => {
    render(<RootErrorFallback error={new Error('boom')} resetErrorBoundary={vi.fn()} />)

    expect(screen.getByText('予期しないエラーが発生しました。')).toBeInTheDocument()
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent('Error: boom')
    expect(screen.getByRole('button', { name: /再読み込み/ })).toBeInTheDocument()
  })

  it('再読み込みボタンで location.reload を呼ぶ', () => {
    const reload = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload },
      writable: true,
    })

    render(<RootErrorFallback error={new Error('boom')} resetErrorBoundary={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /再読み込み/ }))

    expect(reload).toHaveBeenCalledTimes(1)
  })
})
