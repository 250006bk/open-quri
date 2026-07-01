import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { TestApiProvider } from '@/test/api-test-utils'
import { RecommendedQuestionsCard } from './RecommendedQuestionsCard'

// --- モック ---

const mockApiGet = vi.fn()

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    api: {
      GET: (...args: unknown[]) => mockApiGet(...args),
    },
  }
})

// --- ヘルパー ---

function mockOk(data: unknown) {
  return {
    data,
    error: undefined,
    response: new Response(null, { status: 200, headers: { 'Content-Length': '1' } }),
  }
}

function renderCard(
  onSelectQuestion = vi.fn(),
  props?: { courseSlug?: string; lectureSlug?: string }
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <TestApiProvider>
        <RecommendedQuestionsCard
          onSelectQuestion={onSelectQuestion}
          courseSlug={props?.courseSlug}
          lectureSlug={props?.lectureSlug}
        />
      </TestApiProvider>
    </QueryClientProvider>
  )
}

// --- テスト ---

describe('RecommendedQuestionsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // カードは推薦フラグ有効時にのみ表示されるため、明示的に有効化する（既定は無効）。
    vi.stubEnv('VITE_RECOMMENDATIONS_ENABLED', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('推薦トピックがある場合、トピック名をテンプレに当てはめた質問が表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([
            { slug: 'attention-mechanism', names: [{ locale: 'ja', name: 'アテンション機構' }] },
          ])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    renderCard()

    await waitFor(() => {
      expect(screen.getByText('アテンション機構とはなんですか？')).toBeInTheDocument()
    })
  })

  it('質問アイテムをクリックすると onSelectQuestion がテンプレ質問テキストで呼ばれる', async () => {
    const user = userEvent.setup()
    const onSelectQuestion = vi.fn()

    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([{ slug: 'backpropagation', names: [{ locale: 'ja', name: '誤差逆伝播法' }] }])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    renderCard(onSelectQuestion)

    const questionButton = await screen.findByText('誤差逆伝播法とはなんですか？')
    await user.click(questionButton)

    expect(onSelectQuestion).toHaveBeenCalledWith('誤差逆伝播法とはなんですか？')
  })

  it('推薦トピックが空の場合、何もレンダーしない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(mockOk([]))
      }
      return Promise.resolve(mockOk([]))
    })

    const { container } = renderCard()

    await waitFor(() => {
      expect(mockApiGet).toHaveBeenCalledWith('/v1/users/me/recommended-topics', expect.anything())
    })

    expect(container.firstChild).toBeNull()
  })

  it('複数トピックがある場合、それぞれのテンプレ質問が表示される', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([
            { slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] },
            { slug: 'topic-b', names: [{ locale: 'ja', name: 'トピックB' }] },
          ])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    renderCard()

    await waitFor(() => {
      expect(screen.getByText('トピックAとはなんですか？')).toBeInTheDocument()
    })
    expect(screen.getByText('トピックBとはなんですか？')).toBeInTheDocument()
  })

  it('推薦トピックが 4 件を超える場合、最大 4 件までしか表示しない', async () => {
    mockApiGet.mockImplementation((url: string) => {
      if (url === '/v1/users/me/recommended-topics') {
        return Promise.resolve(
          mockOk([
            { slug: 'topic-1', names: [{ locale: 'ja', name: 'トピック1' }] },
            { slug: 'topic-2', names: [{ locale: 'ja', name: 'トピック2' }] },
            { slug: 'topic-3', names: [{ locale: 'ja', name: 'トピック3' }] },
            { slug: 'topic-4', names: [{ locale: 'ja', name: 'トピック4' }] },
            { slug: 'topic-5', names: [{ locale: 'ja', name: 'トピック5' }] },
            { slug: 'topic-6', names: [{ locale: 'ja', name: 'トピック6' }] },
          ])
        )
      }
      return Promise.resolve(mockOk([]))
    })

    renderCard()

    await waitFor(() => {
      expect(screen.getByText('トピック1とはなんですか？')).toBeInTheDocument()
    })
    expect(screen.getByText('トピック4とはなんですか？')).toBeInTheDocument()
    expect(screen.queryByText('トピック5とはなんですか？')).toBeNull()
    expect(screen.queryByText('トピック6とはなんですか？')).toBeNull()
  })

  it('courseSlug を渡すと、そのコーススコープの推薦トピックが表示される', async () => {
    mockApiGet.mockImplementation(
      (url: string, opts: { params?: { query?: Record<string, string> } }) => {
        if (url === '/v1/users/me/recommended-topics') {
          const courseSlug = opts?.params?.query?.course_slug
          if (courseSlug === 'intro-ml') {
            return Promise.resolve(
              mockOk([{ slug: 'neural-net', names: [{ locale: 'ja', name: 'ニューラルネット' }] }])
            )
          }
          return Promise.resolve(mockOk([]))
        }
        return Promise.resolve(mockOk([]))
      }
    )

    renderCard(vi.fn(), { courseSlug: 'intro-ml' })

    await waitFor(() => {
      expect(screen.getByText('ニューラルネットとはなんですか？')).toBeInTheDocument()
    })
  })
})
