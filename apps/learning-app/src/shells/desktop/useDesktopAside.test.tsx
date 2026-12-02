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
  mockApiGet.mockReset()
})

describe('useDesktopAside', () => {
  it('どちらも開いていなければ、横の欄を出さない', () => {
    renderAside()

    expect(screen.getByText('横の欄なし')).toBeInTheDocument()
  })

  it('スライドと HTML の教材の両方が開いていても、欄は 1 つだけ描く', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // 読めないときの知らせで、どちらの欄を描いたかを見分ける
    mockApiGet.mockImplementation(async () => ({
      data: undefined,
      error: { detail: 'not found' },
      response: new Response(null, { status: 404 }),
    }))
    useSlideArtifactPanelStore.getState().openArtifact('11111111-1111-1111-1111-111111111111')
    useHtmlArtifactPanelStore.getState().openArtifact('22222222-2222-2222-2222-222222222222')
    renderAside()

    expect(await screen.findAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByText('HTML の教材を読み込めませんでした')).not.toBeInTheDocument()
  })
})
