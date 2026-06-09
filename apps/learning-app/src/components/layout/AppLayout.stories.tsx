import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppLayout } from './AppLayout'
import type { SidebarCourse, SidebarChat, SidebarUser } from './AppLayout'

const meta = {
  title: 'Layout/AppLayout',
  component: AppLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof AppLayout>

export default meta
type Story = StoryObj<typeof meta>

const mockCourses: SidebarCourse[] = [
  {
    slug: 'llm-2026s',
    title: 'LLM講座 2026 Spring',
    lectures: [
      { slug: 'lecture-01', title: '第1回: LLMの概要と歴史' },
      { slug: 'lecture-02', title: '第2回: Transformer アーキテクチャ' },
      { slug: 'lecture-03', title: '第3回: ニューラルネットワーク入門' },
    ],
  },
]

const mockChats: SidebarChat[] = [
  { id: '1', title: 'Attention機構の直感的な理解' },
  { id: '2', title: 'バッチ正規化の効果' },
  { id: '3', title: '確率分布の復習' },
]

const mockUser: SidebarUser = { email: 'tanaka@example.com' }

function InteractiveAppLayout({ defaultOpen = true }: { defaultOpen?: boolean }) {
  const [sidebarOpen, setSidebarOpen] = useState(defaultOpen)
  return (
    <AppLayout
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      renderHomeLink={(props) => <a href="/" {...props} />}
      courses={mockCourses}
      activeCourseSlug="llm-2026s"
      recentChats={mockChats}
      user={mockUser}
      theme="light"
    >
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">メインコンテンツ領域</p>
      </div>
    </AppLayout>
  )
}

export const SidebarOpen: Story = {
  render: () => <InteractiveAppLayout defaultOpen={true} />,
}

export const SidebarClosed: Story = {
  render: () => <InteractiveAppLayout defaultOpen={false} />,
}

/**
 * モバイル幅（iPhone SE）でサイドバーを開いた状態。<lg ではサイドバーが overlay（Radix モーダル）
 * として表示され、背後はスクロールロック / focus trap される。下端・左端の safe-area 適用後に
 * 見切れが無いこと、メニューボタンが 44px タップ領域になることの確認用。
 *
 * Canvas + viewport ツールバーで iPhone 幅にして確認する（autodocs はデスクトップ幅で描画されるため
 * overlay 化は再現しない）。
 *
 * @summary <lg でサイドバーが overlay 化する挙動の確認用（iPhone 幅）
 */
export const MobileSidebarOpen: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <InteractiveAppLayout defaultOpen={true} />,
}
