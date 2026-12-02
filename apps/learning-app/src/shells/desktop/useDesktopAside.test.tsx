import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockApiGet = vi.fn()

vi.mock('@/lib/desktop-api', async () => {
  const { default: createQueryClient } = await import('openapi-react-query')
  return {
    $desktopApi: createQueryClient({
      GET: (...args: unknown[]) => mockApiGet(...args),
    } as never),
  }
})

import { useHtmlArtifactPanelStore } from '@/features/html-artifacts'
import { useMarkdownArtifactPanelStore } from '@/features/markdown-artifacts'
import { useSlideArtifactPanelStore } from '@/features/slide-artifacts'
import { useDesktopAside } from './useDesktopAside'

function Aside() {
  return <>{useDesktopAside() ?? <p>横の欄なし</p>}</>
}

function renderAside() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <Aside />
    </QueryClientProvider>
  )
}

afterEach(() => {
  useSlideArtifactPanelStore.getState().close()
  useHtmlArtifactPanelStore.getState().close()
  useMarkdownArtifactPanelStore.getState().close()
  mockApiGet.mockReset()
})

// 読めないときの知らせで、どの欄を描いたかを見分ける
function failToLoad() {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockApiGet.mockImplementation(async () => ({
    data: undefined,
    error: { detail: 'not found' },
    response: new Response(null, { status: 404 }),
  }))
}

describe('useDesktopAside', () => {
  it('どれも開いていなければ、横の欄を出さない', () => {
    renderAside()

    expect(screen.getByText('横の欄なし')).toBeInTheDocument()
  })

  it('テキスト教材が開いていれば、その欄を描く', async () => {
    failToLoad()
    useMarkdownArtifactPanelStore.getState().openArtifact('33333333-3333-3333-3333-333333333333')
    renderAside()

    expect(await screen.findByRole('alert')).toHaveTextContent('テキスト教材を読み込めませんでした')
  })

  it('開くときにほかを閉じる約束が破れて 3 つとも開いていても、欄は 1 つだけ描く', async () => {
    failToLoad()
    useSlideArtifactPanelStore.getState().openArtifact('11111111-1111-1111-1111-111111111111')
    useHtmlArtifactPanelStore.getState().openArtifact('22222222-2222-2222-2222-222222222222')
    useMarkdownArtifactPanelStore.getState().openArtifact('33333333-3333-3333-3333-333333333333')
    renderAside()

    expect(await screen.findAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('スライドを読み込めませんでした')
  })
})
