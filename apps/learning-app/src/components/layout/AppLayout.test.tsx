import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { stubMatchMedia } from '@/test/matchMedia'
import { AppLayout, type SidebarChat } from './AppLayout'

const chats: SidebarChat[] = [
  { id: 'chat-1', title: 'Attention機構の直感的な理解' },
  { id: 'chat-2', title: 'バッチ正規化の効果について' },
]

function renderLayout(onRenameChat: (id: string, title: string) => void | Promise<void>) {
  stubMatchMedia(true)
  render(
    <AppLayout
      sidebarOpen
      onToggleSidebar={vi.fn()}
      recentChats={chats}
      onRenameChat={onRenameChat}
    >
      <div>メインコンテンツ</div>
    </AppLayout>
  )
}

async function startRenaming(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: `${chats[0].title}のその他の操作` }))
  await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
  return screen.getByRole('textbox', { name: `${chats[0].title}の名前を変更` })
}

describe('AppLayout のサイドバー', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('名前変更のコールバックがないときは操作メニューを表示しない', () => {
    stubMatchMedia(true)
    render(
      <AppLayout sidebarOpen onToggleSidebar={vi.fn()} recentChats={chats}>
        <div>メインコンテンツ</div>
      </AppLayout>
    )

    expect(screen.queryByRole('button', { name: `${chats[0].title}のその他の操作` })).toBeNull()
  })

  it('サイドバーから変更した履歴IDとタイトルを通知する', async () => {
    const user = userEvent.setup()
    const onRenameChat = vi.fn()
    renderLayout(onRenameChat)

    const input = await startRenaming(user)
    await user.clear(input)
    await user.type(input, '新しい名前{Enter}')

    expect(onRenameChat).toHaveBeenCalledWith(chats[0].id, '新しい名前')
  })
})
