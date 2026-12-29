import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { SidebarContent } from '@/features/navigation'
import { DesktopLayout } from '@/shells/desktop/components/DesktopLayout'
import { mockSidebarProps } from '@/stories/fixtures/mock-sidebar-data'
import { ProjectScreen } from './project-screen'

const projects = {
  items: [
    { id: 'project-1', title: '短歌の生成' },
    { id: 'project-2', title: '売上の予測' },
  ],
  activeId: 'project-1',
  onClick: fn(),
}

const meta = {
  title: 'Screens/ProjectScreen',
  component: ProjectScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    title: '短歌の生成',
    goal: '自分の短歌を学習させて、短歌を 10 首作る',
    description: '## 学習の背景\n\n- 線形代数は履修済み\n- 研究室配属まであと 1 か月',
    chats: [
      { id: 'chat-1', title: '言語モデルのしくみの教材を作って' },
      { id: 'chat-2', title: '短歌の生成に取り組みたい' },
    ],
    onSubmit: fn(),
    onChatClick: fn(),
  },
  decorators: [
    (Story) => (
      <DesktopLayout
        title="短歌の生成"
        sidebarOpen
        onToggleSidebar={fn()}
        onBack={fn()}
        onForward={fn()}
        sidebar={<SidebarContent {...mockSidebarProps} projects={projects} />}
      >
        <Story />
      </DesktopLayout>
    ),
  ],
} satisfies Meta<typeof ProjectScreen>

export default meta
type Story = StoryObj<typeof meta>

/** プロジェクトの内容を確かめて、続きのチャットを選ぶか、新しいチャットを始める */
export const Default: Story = {}

/** 名前だけを決めて始めたプロジェクト。ゴールの決め方を示す */
export const TitleOnly: Story = { args: { goal: null, description: null } }

/** 新しいチャットを始められなかったとき。書いた質問を残し、もう一度送れるようにする */
export const StartFailed: Story = {
  args: { startError: 'failed', unsentMessage: '短歌の作り方の教材を作って' },
}
