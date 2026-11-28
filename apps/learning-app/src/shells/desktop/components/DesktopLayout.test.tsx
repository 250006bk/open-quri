import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { SidebarChat } from '@/components/layout/sidebar'
import { DesktopLayout } from './DesktopLayout'

const chats: SidebarChat[] = [{ id: 'chat-1', title: 'Attention機構の直感的な理解' }]

function renderLayout(overrides: Partial<Parameters<typeof DesktopLayout>[0]> = {}) {
  const props = {
    sidebarOpen: true,
    onToggleSidebar: vi.fn(),
    onBack: vi.fn(),
    onForward: vi.fn(),
    recentChats: chats,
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

    expect(screen.getByText(chats[0].title)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'サイドバーを閉じる' }))

    expect(onToggleSidebar).toHaveBeenCalledOnce()
  })

  it('サイドバーを閉じているときは、サイドバーの中身を出さず、開くボタンを出す', () => {
    renderLayout({ sidebarOpen: false })

    expect(screen.queryByText(chats[0].title)).not.toBeInTheDocument()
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
})
