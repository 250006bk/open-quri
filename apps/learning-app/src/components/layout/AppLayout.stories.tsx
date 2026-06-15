import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppLayout } from './AppLayout'
import type {
  SidebarCourse,
  SidebarChat,
  SidebarInstructorQuestion,
  SidebarUser,
} from './AppLayout'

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

const mockInstructorQuestions: SidebarInstructorQuestion[] = [
  {
    id: 'esc-1',
    question: 'Attention機構について教えてください',
    status: 'answered',
    unread: true,
  },
  { id: 'esc-2', question: '誤差逆伝播の導出がよく分かりません', status: 'open' },
]

const mockUser: SidebarUser = { email: 'tanaka@example.com' }

function InteractiveAppLayout({
  defaultOpen = true,
  instructorQuestions,
  initialActiveInstructorQuestionId,
}: {
  defaultOpen?: boolean
  instructorQuestions?: SidebarInstructorQuestion[]
  initialActiveInstructorQuestionId?: string
}) {
  const [sidebarOpen, setSidebarOpen] = useState(defaultOpen)
  const [activeInstructorQuestionId, setActiveInstructorQuestionId] = useState(
    initialActiveInstructorQuestionId
  )
  return (
    <AppLayout
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      renderHomeLink={(props) => <a href="/" {...props} />}
      courses={mockCourses}
      activeCourseSlug="llm-2026s"
      recentChats={mockChats}
      instructorQuestions={instructorQuestions}
      activeInstructorQuestionId={activeInstructorQuestionId}
      onInstructorQuestionClick={setActiveInstructorQuestionId}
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

/**
 * サイドバーに「講師への質問」セクションを出した状態。スレッド横断で講師に質問した内容を
 * 一覧化し、どのスレッドにあるか分からなくなる問題を解消する。回答済み（チェック）と回答待ち
 * （時計）をアイコンで、未読の新着回答を末尾の未読ドットで示す。選択中は背景でハイライトする。
 *
 * 項目クリックの実体（質問元スレッドへ遷移して詳細パネルを開く）はページ層の責務。ここでは
 * AppLayout の `instructorQuestions` / `activeInstructorQuestionId` / `onInstructorQuestionClick` の描画のみを確認する。
 *
 * @summary サイドバーの「講師への質問」一覧（回答済み/待ち・未読・選択中）の表示確認
 */
export const WithInstructorQuestions: Story = {
  render: () => (
    <InteractiveAppLayout
      defaultOpen={true}
      instructorQuestions={mockInstructorQuestions}
      initialActiveInstructorQuestionId="esc-1"
    />
  ),
}
