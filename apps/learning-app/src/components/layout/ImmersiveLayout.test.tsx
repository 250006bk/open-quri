import { describe, it, expect, vi, afterEach } from 'vitest'
import { useEffect } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImmersiveLayout } from './ImmersiveLayout'
import { stubMatchMedia } from '@/test/matchMedia'

describe('ImmersiveLayout', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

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

  it('headerActions の祖先に pointer-events-none が無い（実機でヘッダーボタンがタップ不能になる回帰の防止）', () => {
    render(
      <ImmersiveLayout onClose={vi.fn()} headerActions={<button>Zoom</button>}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    // 外枠に pointer-events-none を付けると実機でボタンがタップできなくなる（過去2度再発）
    for (let el: HTMLElement | null = screen.getByText('Zoom'); el; el = el.parentElement) {
      expect(el.className).not.toContain('pointer-events-none')
    }
  })

  it('コンテンツをタップしても headerActions が無効化・非表示にならない（縦スクロールPDFでの回帰防止）', () => {
    render(
      <ImmersiveLayout onClose={vi.fn()} headerActions={<button>Zoom</button>}>
        <div>コンテンツ</div>
      </ImmersiveLayout>
    )

    // 縦スクロールPDFでは常にコンテンツをタップ/スクロールする。タップで操作UIが消えると致命的。
    fireEvent.click(screen.getByText('コンテンツ'))

    // タップ後も headerActions の祖先が pointer-events-none / opacity-0 にならないこと
    for (let el: HTMLElement | null = screen.getByText('Zoom'); el; el = el.parentElement) {
      expect(el.className).not.toContain('pointer-events-none')
      expect(el.className).not.toContain('opacity-0')
    }
  })

  // --- 右パネル（チャット）のレイアウト分岐 ---

  describe('右パネルのレイアウト', () => {
    it('パネルが開いているときに閉じた状態用の開くボタンを表示しない', () => {
      stubMatchMedia(false)
      render(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen
          onToggleSidePanel={vi.fn()}
        >
          <div>コンテンツ</div>
        </ImmersiveLayout>
      )

      expect(screen.queryByRole('button', { name: 'パネルを開く' })).not.toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: 'パネル' })).toBeInTheDocument()
    })

    it('デスクトップ + パネル開で、リサイズ可能なインラインパネルとして描画される', () => {
      stubMatchMedia(true) // isDesktop = true
      render(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen
          onToggleSidePanel={vi.fn()}
        >
          <div>コンテンツ</div>
        </ImmersiveLayout>
      )

      // サイドパネル内容が表示される
      expect(screen.getByText('チャットパネル')).toBeInTheDocument()
      // react-resizable-panels のドラッグハンドル（separator role）が存在する
      expect(screen.getByRole('separator')).toBeInTheDocument()
    })

    it('デスクトップ + パネル閉では、リサイズハンドルもパネルも描画されない', () => {
      stubMatchMedia(true)
      render(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen={false}
          onToggleSidePanel={vi.fn()}
        >
          <div>コンテンツ</div>
        </ImmersiveLayout>
      )

      expect(screen.queryByText('チャットパネル')).not.toBeInTheDocument()
      expect(screen.queryByRole('separator')).not.toBeInTheDocument()
      // メインコンテンツは表示される
      expect(screen.getByText('コンテンツ')).toBeInTheDocument()
    })

    it('デスクトップでパネル開閉を切り替えてもメインコンテンツは再マウントされない', () => {
      stubMatchMedia(true)
      const mountSpy = vi.fn()
      function MountProbe() {
        useEffect(() => {
          mountSpy()
        }, [])
        return <div>コンテンツ</div>
      }

      const { rerender } = render(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen={false}
          onToggleSidePanel={vi.fn()}
        >
          <MountProbe />
        </ImmersiveLayout>
      )
      expect(mountSpy).toHaveBeenCalledTimes(1)

      // パネルを開く: メイン側は同じ Group / Panel 配下に留まるため再マウントされない
      rerender(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen
          onToggleSidePanel={vi.fn()}
        >
          <MountProbe />
        </ImmersiveLayout>
      )
      expect(mountSpy).toHaveBeenCalledTimes(1)

      // パネルを閉じても同様
      rerender(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen={false}
          onToggleSidePanel={vi.fn()}
        >
          <MountProbe />
        </ImmersiveLayout>
      )
      expect(mountSpy).toHaveBeenCalledTimes(1)
    })

    it('モバイルではリサイズハンドルを使わずオーバーレイ（separator なし）で描画される', () => {
      stubMatchMedia(false) // isDesktop = false
      render(
        <ImmersiveLayout
          onClose={vi.fn()}
          sidePanel={<div>チャットパネル</div>}
          sidePanelOpen
          onToggleSidePanel={vi.fn()}
        >
          <div>コンテンツ</div>
        </ImmersiveLayout>
      )

      // オーバーレイ経路: リサイズ separator は存在しない
      expect(screen.queryByRole('separator')).not.toBeInTheDocument()
    })
  })
})
