import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ContentCard } from './content-card'

describe('ContentCard', () => {
  it('form の中に置いてもカード本体のクリックで form を送信しない', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    const onClick = vi.fn()
    render(
      <form onSubmit={onSubmit}>
        <ContentCard icon={<span />} label="講義スライド" onClick={onClick} />
      </form>
    )

    fireEvent.click(screen.getByRole('button', { name: '講義スライド' }))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('actions はカード本体のクリックと独立して押せる', () => {
    const onClick = vi.fn()
    const onAction = vi.fn()
    render(
      <ContentCard
        icon={<span />}
        label="講義スライド"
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
