import type { Meta, StoryObj, Decorator } from '@storybook/react-vite'
import { useState } from 'react'
import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { paths } from '@quri/contracts/types'
import { ApiProvider } from '@/lib/api-context'
import { RecommendedQuestionsCard } from './RecommendedQuestionsCard'

type RecommendedTopic = { slug: string; names: { locale: string; name: string }[] }

// Storybook には MSW を組み込んでいないため、canned JSON を返すクライアントを差し込んで実コンポーネントをマウントする
function withRecommendedTopics(topics: RecommendedTopic[]): Decorator {
  return (Story) => {
    // 推薦フラグは既定で無効なので、story ではカードを見せるため有効化する
    import.meta.env.VITE_RECOMMENDATIONS_ENABLED = 'true'
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async () =>
        new Response(JSON.stringify(topics), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    })
    const $api = createQueryClient(client)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return (
      <QueryClientProvider client={queryClient}>
        <ApiProvider value={{ api: $api, client }}>
          <Story />
        </ApiProvider>
      </QueryClientProvider>
    )
  }
}

/** クリックされた質問を表示して onSelectQuestion の発火を確認できるラッパー。 */
function CardHarness() {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <div className="max-w-2xl space-y-2">
      <RecommendedQuestionsCard onSelectQuestion={setSelected} />
      {selected && (
        <p className="text-xs text-muted-foreground">
          選択された質問: <span className="font-medium text-foreground">{selected}</span>
        </p>
      )}
    </div>
  )
}

/** チャット入力欄の直上に、推薦トピックの質問を最大 4 件の pill で出す。押すと `onSelectQuestion` に質問が渡る */
const meta = {
  title: 'Components/recommendations/RecommendedQuestionsCard',
  component: RecommendedQuestionsCard,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  render: () => <CardHarness />,
} satisfies Meta<typeof RecommendedQuestionsCard>

export default meta
type Story = StoryObj<typeof meta>

const TOPICS: RecommendedTopic[] = [
  { slug: 'attention-mechanism', names: [{ locale: 'ja', name: 'アテンション機構' }] },
  { slug: 'backpropagation', names: [{ locale: 'ja', name: '誤差逆伝播法' }] },
  {
    slug: 'transformer-architecture',
    names: [{ locale: 'ja', name: 'Transformer アーキテクチャ' }],
  },
  { slug: 'gradient-descent', names: [{ locale: 'ja', name: '勾配降下法' }] },
]

/** 推薦質問が複数ある通常状態 */
export const WithQuestions: Story = {
  decorators: [withRecommendedTopics(TOPICS)],
}

/** 推薦トピックが 1 件だけの状態。グラフが疎な初期段階や、所属コースのトピックが少ないときに出る */
export const SingleQuestion: Story = {
  decorators: [withRecommendedTopics([TOPICS[0]])],
}

/** 推薦トピックがなくカードを描画しない状態。トピック未整備や topic_relations グラフが空のときに出る */
export const NoRecommendations: Story = {
  decorators: [withRecommendedTopics([])],
}
