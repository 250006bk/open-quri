import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import RootErrorFallback from './RootErrorFallback'

describe('RootErrorFallback', () => {
  it('想定外エラーの診断コードと再読み込みボタンを表示する', () => {
    render(<RootErrorFallback error={new Error('boom')} resetErrorBoundary={vi.fn()} />)

    expect(screen.getByText('予期しないエラーが発生しました。')).toBeInTheDocument()
    expect(screen.getByTestId('error-diagnostic-detail')).toHaveTextContent('Error: boom')
    // 再読み込みは window.location.reload を呼ぶだけ。jsdom 環境差を避けるため click 検証はしない
    expect(screen.getByRole('button', { name: /再読み込み/ })).toBeInTheDocument()
  })
})
