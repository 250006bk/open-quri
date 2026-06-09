import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ChatPanelErrorBanner } from './chat'

describe('ChatPanelErrorBanner', () => {
  it('エラーメッセージを表示する', () => {
    render(<ChatPanelErrorBanner>エラーが発生しました</ChatPanelErrorBanner>)

    expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
  })

  it('data-slot="chat-panel-error-banner" 属性を持つ', () => {
    render(<ChatPanelErrorBanner>エラー</ChatPanelErrorBanner>)

    expect(screen.getByTestId('chat-panel-error-banner')).toBeInTheDocument()
  })

  it('AlertCircle アイコンを含む', () => {
    render(<ChatPanelErrorBanner>エラー</ChatPanelErrorBanner>)

    const banner = screen.getByTestId('chat-panel-error-banner')
    expect(banner.querySelector('svg')).toBeInTheDocument()
  })

  it('destructive スタイルクラスを持つ', () => {
    render(<ChatPanelErrorBanner>エラー</ChatPanelErrorBanner>)

    const banner = screen.getByTestId('chat-panel-error-banner')
    expect(banner.className).toContain('bg-destructive/10')
    expect(banner.className).toContain('text-destructive-foreground')
  })
})
