import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DesktopLayout } from './DesktopLayout'

function renderLayout(overrides: Partial<Parameters<typeof DesktopLayout>[0]> = {}) {
  const props = {
    sidebarOpen: true,
    onToggleSidebar: vi.fn(),
    onBack: vi.fn(),
    onForward: vi.fn(),
    sidebar: <p>サイドバーの中身</p>,
    ...overrides,
  }
  render(
    <DesktopLayout {...props}>
      <div>メインコンテンツ</div>
    </DesktopLayout>
  )
  return { ...props, user: userEvent.setup() }
}

describe('DesktopLayout', () => {
  it('上の行の戻る・進むで、それぞれ前と次の画面に移る操作を呼ぶ', async () => {
    const { onBack, onForward, user } = renderLayout()

    await user.click(screen.getByRole('button', { name: '戻る' }))
    await user.click(screen.getByRole('button', { name: '進む' }))

    expect(onBack).toHaveBeenCalledOnce()
    expect(onForward).toHaveBeenCalledOnce()
  })

  it('サイドバーを開いているときは、サイドバーの中身と、閉じるボタンを出す', async () => {
    const { onToggleSidebar, user } = renderLayout({ sidebarOpen: true })

    expect(screen.getByText('サイドバーの中身')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'サイドバーを閉じる' }))

    expect(onToggleSidebar).toHaveBeenCalledOnce()
  })

  it('サイドバーを閉じているときは、サイドバーの中身を出さず、開くボタンを出す', () => {
    renderLayout({ sidebarOpen: false })

    expect(screen.queryByText('サイドバーの中身')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'サイドバーを開く' })).toBeInTheDocument()
  })

  it('開いている画面の題名を、上端の行に出す', () => {
    renderLayout({ title: 'Attention機構の直感的な理解' })

    expect(screen.getByRole('banner')).toHaveTextContent('Attention機構の直感的な理解')
  })

  it('本文を出す', () => {
    renderLayout()

    expect(screen.getByRole('main')).toHaveTextContent('メインコンテンツ')
  })

  it('右の欄を渡したときは、本文の外に並べて出す', () => {
    renderLayout({ aside: <p>スライドの欄</p> })

    expect(screen.getByRole('complementary', { name: '右の欄' })).toHaveTextContent('スライドの欄')
    expect(screen.getByRole('main')).not.toHaveTextContent('スライドの欄')
  })

  it('右の欄を渡さないときは、右の欄を出さない', () => {
    renderLayout()

    expect(screen.queryByRole('complementary', { name: '右の欄' })).not.toBeInTheDocument()
  })
})
