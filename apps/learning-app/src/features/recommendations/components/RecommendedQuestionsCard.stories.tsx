import type { Meta, StoryObj, Decorator } from '@storybook/react-vite'
import { useState } from 'react'
import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { paths } from '@quri/contracts/types'
import { ApiProvider } from '@/lib/api-context'
import { RecommendedQuestionsCard } from './RecommendedQuestionsCard'

type RecommendedTopic = { slug: string; names: { locale: string; name: string }[] }

/**
 * 実コンポーネントをそのままマウントするためのデコレーター。
 *
 * Storybook には MSW を組み込んでいないため、`/v1/users/me/recommended-topics` への
 * リクエストに対し canned JSON を返す openapi-fetch クライアントを差し込み、
 * `useRecommendedQuestions` フック経由のデータ取得を成立させる。
 * これにより `RecommendedQuestionsCard` 本体のレイアウト変更が story に反映される。
 */
function withRecommendedTopics(topics: RecommendedTopic[]): Decorator {
  return (Story) => {
    // 推薦フラグは既定で無効（本番では呼び出し停止中）。story ではカードの表示を
    // ドキュメントするため有効化する。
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

/**
 * 推薦トピック質問カード。
 *
 * チャット入力欄の直上に表示し、PageRank ベースの推薦トピックを
 * 「{topic}とはなんですか？」テンプレに当てはめてクリック可能な pill として
 * 最大 4 件列挙する（タイトルなし）。クリックすると質問テキストが
 * `onSelectQuestion` に渡る。ロード中・推薦 0 件のときは何もレンダーしない。
 */
const meta = {
  title: 'Features/Recommendations/RecommendedQuestionsCard',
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

/**
 * 推薦質問が複数ある通常状態。
 * 質問 pill をクリックすると `onSelectQuestion` にテキストが渡る。
 */
export const WithQuestions: Story = {
  decorators: [withRecommendedTopics(TOPICS)],
}

/**
 * 推薦トピックが 1 件のみの状態。
 * グラフが疎な初期段階や所属コースのトピックが少ないときの表示確認用。
 */
export const SingleQuestion: Story = {
  decorators: [withRecommendedTopics([TOPICS[0]])],
}

/**
 * 推薦トピックがない状態（カードは描画されない）。
 * 所属コースのトピック未整備や topic_relations グラフが空の場合に該当する。
 */
export const NoRecommendations: Story = {
  decorators: [withRecommendedTopics([])],
}
