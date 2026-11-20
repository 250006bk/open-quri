import { describe, it, expect, vi } from 'vitest'
import { useRef, useState } from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OverlayPanel } from './overlay-panel'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'

function ControlledHarness({
  initialOpen = false,
  onOpenChange,
  direction = 'ltr',
  side = 'start',
}: {
  initialOpen?: boolean
  onOpenChange?: (open: boolean) => void
  direction?: 'ltr' | 'rtl'
  side?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(initialOpen)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <DirectionProvider dir={direction}>
      <div dir={direction}>
        <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
          パネルを開く
        </button>
        <OverlayPanel
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            onOpenChange?.(next)
          }}
          side={side}
          ariaLabel="ナビゲーション"
          restoreFocusRef={triggerRef}
        >
          <button type="button">パネル内ボタン</button>
        </OverlayPanel>
      </div>
    </DirectionProvider>
  )
}

describe('OverlayPanel', () => {
  it('open=false ではダイアログを描画しない', () => {
    render(<ControlledHarness initialOpen={false} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('open=true で role="dialog" + aria-modal + アクセシブル名を持つ', () => {
    render(<ControlledHarness initialOpen={true} />)
    const dialog = screen.getByRole('dialog', { name: 'ナビゲーション' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('RTL の direction を Portal 内のダイアログへ渡す', () => {
    render(<ControlledHarness initialOpen direction="rtl" />)
    const dialog = screen.getByRole('dialog', { name: 'ナビゲーション' })
    expect(dialog).toHaveAttribute('dir', 'rtl')
  })

  it('開いている間は背後スクロールをロックし、閉じると解除する', async () => {
    const user = userEvent.setup()
    render(<ControlledHarness initialOpen={true} />)
    await screen.findByRole('dialog')

    // Radix(RemoveScroll) は開いている間 body に data-scroll-locked を付与する。
    // 実スクロール元（<main> 等のネストした overflow コンテナ）も含めてロックされる。
    expect(document.body).toHaveAttribute('data-scroll-locked')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.body).not.toHaveAttribute('data-scroll-locked')
  })

  it('Esc で onOpenChange(false) が呼ばれ閉じる', async () => {
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(<ControlledHarness initialOpen={true} onOpenChange={onOpenChange} />)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('閉じるとフォーカスを開くボタンへ戻す', async () => {
    const user = userEvent.setup()
    render(<ControlledHarness />)
    const trigger = screen.getByRole('button', { name: 'パネルを開く' })
    await user.click(trigger)
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(trigger).toHaveFocus()
  })

  it('Esc は preventDefault され、親の window Escape ハンドラを通さない', () => {
    // ImmersiveLayout の「Escape で教材ごと閉じる」window ハンドラ相当を後段に置く
    const parentEscape = vi.fn()
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) parentEscape()
    }
    window.addEventListener('keydown', handler)
    try {
      render(<ControlledHarness initialOpen={true} />)
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
      // overlay 側が preventDefault するため親ハンドラは発火しない
      expect(parentEscape).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', handler)
    }
  })

  it('開くとフォーカスがパネル内へ移る（focus trap）', async () => {
    const user = userEvent.setup()
    render(<ControlledHarness initialOpen={false} />)

    const trigger = screen.getByRole('button', { name: 'パネルを開く' })
    trigger.focus()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    const dialog = await screen.findByRole('dialog')
    // 開くとフォーカスがトリガーを離れ、パネル内に収まる。
    // close 時のトリガーへの focus 復帰は Radix が担保するが jsdom では再現しないため
    // 実ブラウザ / iOS Simulator で確認する（testing.md: jsdom で証明できない挙動は assert しない）。
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
    expect(trigger).not.toHaveFocus()
  })
})
