import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { LocaleProvider } from '@/app/LocaleProvider'
import { useLocaleStore } from '@/stores/localeStore'
import { stubMatchMedia } from '@/test/matchMedia'
import type { SidebarChat, SidebarCourse } from './SidebarContent'
import { SidebarContent } from './SidebarContent'

const chats: SidebarChat[] = [
  { id: 'chat-1', title: 'Attention機構の直感的な理解' },
  { id: 'chat-2', title: 'バッチ正規化の効果について' },
]

function renderLayout(onRenameChat: (id: string, title: string) => void | Promise<void>) {
  stubMatchMedia(true)
  render(<SidebarContent recentChats={chats} onRenameChat={onRenameChat} />)
}

async function startRenaming(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: `${chats[0].title}のその他の操作` }))
  await user.click(await screen.findByRole('menuitem', { name: '名前を変更' }))
  return screen.getByRole('textbox', { name: `${chats[0].title}の名前を変更` })
}

describe('SidebarContent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    act(() => useLocaleStore.setState({ locale: 'ja' }))
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('名前変更のコールバックがないときは操作メニューを表示しない', () => {
    stubMatchMedia(true)
    render(<SidebarContent recentChats={chats} />)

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

  it('サイドバーのコースと講義に API が選んだ言語を適用する', () => {
    stubMatchMedia(true)
    render(
      <SidebarContent
        activeCourseSlug="arabic"
        courses={[
          {
            slug: 'arabic',
            title: 'Quri: مقدمة في النماذج اللغوية',
            titleLocale: 'ar',
            lectures: [
              { slug: 'lecture', title: '2026: أساسيات النماذج اللغوية', titleLocale: 'ar' },
            ],
          },
        ]}
      />
    )

    expect(screen.getByText('Quri: مقدمة في النماذج اللغوية')).toHaveAttribute('lang', 'ar')
    expect(screen.getByText('Quri: مقدمة في النماذج اللغوية')).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText('2026: أساسيات النماذج اللغوية')).toHaveAttribute('lang', 'ar')
  })

  it('アラビア語 UI でもメールアドレスを LTR で表示する', () => {
    stubMatchMedia(true)
    act(() => useLocaleStore.setState({ locale: 'ar' }))
    const email = 'very-long-student-address-that-overflows-the-sidebar@example.university.edu'

    render(
      <LocaleProvider>
        <SidebarContent user={{ email }} />
      </LocaleProvider>
    )

    const emailValue = screen.getByText(email)
    expect(document.documentElement.dir).toBe('rtl')
    expect(emailValue).toHaveAttribute('dir', 'ltr')
  })
})

describe('SidebarContent の提供終了したコース', () => {
  const courses: SidebarCourse[] = [
    { slug: 'active', title: '継続中コース' },
    { slug: 'closed', title: '終了コース', closed: true },
  ]

  function renderCourses(props: { activeCourseSlug?: string; onCourseClick?: () => void } = {}) {
    stubMatchMedia(true)
    render(<SidebarContent courses={courses} {...props} />)
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('終了コースを受講中のコースに出さず、継続中コースだけを出す', () => {
    renderCourses()

    expect(screen.getByRole('button', { name: '継続中コース' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '終了コース' })).toBeNull()
  })

  it('終了コースがなければ折りたたみ領域を出さない', () => {
    stubMatchMedia(true)
    render(<SidebarContent courses={[{ slug: 'active', title: '継続中コース' }]} />)

    expect(screen.queryByRole('button', { name: /提供終了したコース/ })).toBeNull()
  })

  it('終了コースは既定で折りたたまれ、開くと選べる', async () => {
    const user = userEvent.setup()
    const onCourseClick = vi.fn()
    renderCourses({ onCourseClick })

    const toggle = screen.getByRole('button', { name: /提供終了したコース/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('button', { name: '終了コース' }))

    expect(onCourseClick).toHaveBeenCalledWith('closed')
  })

  it('表示中のコースが終了コースなら、折りたたみ領域を開いた状態で出す', () => {
    renderCourses({ activeCourseSlug: 'closed' })

    expect(screen.getByRole('button', { name: /提供終了したコース/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(screen.getByRole('button', { name: '終了コース' })).toBeInTheDocument()
  })

  it('サイドバーを開いたまま表示中のコースが終了コースへ変わると、折りたたみ領域を開く', () => {
    stubMatchMedia(true)
    const layout = (activeCourseSlug: string) => (
      <SidebarContent courses={courses} activeCourseSlug={activeCourseSlug} />
    )
    const { rerender } = render(layout('active'))
    expect(screen.getByRole('button', { name: /提供終了したコース/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )

    rerender(layout('closed'))

    expect(screen.getByRole('button', { name: /提供終了したコース/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(screen.getByRole('button', { name: '終了コース' })).toBeInTheDocument()
  })

  describe('プロジェクト', () => {
    const projects = [
      { id: 'project-1', title: '短歌の生成' },
      { id: 'project-2', title: '売上の予測' },
    ]

    it('一覧から選んだプロジェクトの ID を通知し、開いているものを示す', async () => {
      const onClick = vi.fn()
      render(<SidebarContent projects={{ items: projects, activeId: 'project-1', onClick }} />)

      expect(screen.getByRole('button', { name: '短歌の生成' })).toHaveAttribute(
        'aria-current',
        'page'
      )
      await userEvent.click(screen.getByRole('button', { name: '売上の予測' }))

      expect(onClick).toHaveBeenCalledWith('project-2')
    })

    it('1 つもなければ、作り方を示す', () => {
      render(<SidebarContent projects={{ items: [], onClick: vi.fn() }} />)

      expect(
        screen.getByText(
          'これから取り組みたいことをチャットで伝えると、AIがプロジェクトを提案します。'
        )
      ).toBeInTheDocument()
    })

    it('渡さなければ（Web 版）、欄を出さない', () => {
      render(<SidebarContent />)

      expect(screen.queryByText('プロジェクト')).not.toBeInTheDocument()
    })
  })
})
