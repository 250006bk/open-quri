import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImmersiveLayout } from './ImmersiveLayout'

describe('ImmersiveLayout', () => {
  it('Escキーで onClose が呼ばれる', () => {
    const onClose = vi.fn()
    render(
      <ImmersiveLayout onClose={onClose}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Esc以外のキーでは onClose が呼ばれない', () => {
    const onClose = vi.fn()
    render(
      <ImmersiveLayout onClose={onClose}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('defaultPrevented な Escape イベントでは onClose が呼ばれない', () => {
    const onClose = vi.fn()
    // 子コンポーネントが先に preventDefault する状況をシミュレート
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') e.preventDefault()
      },
      { capture: true, once: true }
    )

    render(
      <ImmersiveLayout onClose={onClose}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('閉じるボタンクリックで onClose が呼ばれる', () => {
    const onClose = vi.fn()
    render(
      <ImmersiveLayout onClose={onClose}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    fireEvent.click(screen.getByLabelText('閉じる'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
