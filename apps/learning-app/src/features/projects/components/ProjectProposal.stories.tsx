import type { Meta, StoryObj } from '@storybook/react-vite'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fn } from 'storybook/test'
import { $desktopApi } from '@/lib/desktop-api'
import { PlatformProvider } from '@/lib/platform'
import { ProjectProposal } from './ProjectProposal'

const PROPOSAL_ID = '77777777-7777-7777-7777-777777777777'
const content = {
  id: PROPOSAL_ID,
  title: '短歌の生成',
  goal: '自分の短歌を学習させて、短歌を10首作る',
  description: '## 学習の背景\n\n- 線形代数は履修済み\n- 研究室配属まであと1か月',
}

/** 手元のバックエンドを使わず、読み終えた提案を渡す */
const withProposal = (reply: object) => (Story: React.ComponentType) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  const { queryKey } = $desktopApi.queryOptions('get', '/v1/project-proposals/{proposal_id}', {
    params: { path: { proposal_id: PROPOSAL_ID } },
  })
  queryClient.setQueryData(queryKey, { ...content, ...reply } as never)
  return (
    <QueryClientProvider client={queryClient}>
      <PlatformProvider value={{ openProject: fn() }}>
        <div className="mx-auto max-w-2xl p-4">
          <Story />
        </div>
      </PlatformProvider>
    </QueryClientProvider>
  )
}

const meta = {
  title: 'Features/Projects/ProjectProposal',
  component: ProjectProposal,
  tags: ['autodocs'],
  args: { proposalId: PROPOSAL_ID },
} satisfies Meta<typeof ProjectProposal>

export default meta
type Story = StoryObj<typeof meta>

/** 返事を待っている提案 */
export const Open: Story = { decorators: [withProposal({ status: 'open' })] }

/** タイトルだけの提案 */
export const TitleOnly: Story = {
  decorators: [withProposal({ status: 'open', goal: null, description: null })],
}

/** 受け入れて、プロジェクトができた提案 */
export const Accepted: Story = {
  decorators: [
    withProposal({ status: 'accepted', project_id: '55555555-5555-5555-5555-555555555555' }),
  ],
}

/** 見送った提案。後からでも作れる */
export const Dismissed: Story = { decorators: [withProposal({ status: 'dismissed' })] }

/** 同じチャットの別の提案から、プロジェクトを作った後の提案 */
export const Closed: Story = { decorators: [withProposal({ status: 'closed' })] }
