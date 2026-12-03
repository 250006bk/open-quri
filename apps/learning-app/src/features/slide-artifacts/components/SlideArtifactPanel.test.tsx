import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

import { useSlideArtifactPanelStore } from '../stores/slideArtifactPanelStore'
import { SlideArtifactPanel } from './SlideArtifactPanel'

// 最初に描くときは Marp の読み込みを待つので、テストが並んで混んでいても待てるようにする
const RENDERED = { timeout: 5000 }

const ARTIFACT_ID = '11111111-1111-1111-1111-111111111111'
const deckMarkdown = (heading: string) =>
  `---\nmarp: true\ntheme: meridian\n---\n\n## ${heading}\n\n---\n\n## 二枚目\n`

function respond(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) }
}

function mockDeck() {
  mockApiGet.mockImplementation(async (path: string) =>
    path === '/v1/artifacts/{artifact_id}'
      ? respond({
          id: ARTIFACT_ID,
          title: '第1週',
          current_checkpoint: 2,
          kind: 'slides',
          markdown: deckMarkdown('直した一枚目'),
          checkpoints: [
            { checkpoint: 1, created_at: '2026-11-29T00:00:00Z' },
            { checkpoint: 2, created_at: '2026-11-29T00:10:00Z' },
          ],
        })
      : respond({ kind: 'slides', checkpoint: 1, markdown: deckMarkdown('最初の一枚目') })
  )
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <SlideArtifactPanel />
    </QueryClientProvider>
  )
}

afterEach(() => {
  useSlideArtifactPanelStore.getState().close()
  mockApiGet.mockReset()
})

describe('SlideArtifactPanel', () => {
  it('開いたスライドの最新のチェックポイントを、題と一緒に出す', async () => {
    mockDeck()
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(
      await screen.findByRole('heading', { name: '直した一枚目' }, RENDERED)
    ).toBeInTheDocument()
    expect(screen.getByText('第1週')).toBeInTheDocument()
  })

  it('チェックポイントを、何回目かではなく編集した日時で選べるようにする', async () => {
    mockDeck()
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    const options = within(
      await screen.findByRole('combobox', { name: '表示する履歴' })
    ).getAllByRole('option')

    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringMatching(/^(\d{1,2}\/\d{1,2} )?\d{2}:\d{2}$/),
      expect.stringMatching(/^(\d{1,2}\/\d{1,2} )?\d{2}:\d{2}（最新）$/),
    ])
  })

  it('前のチェックポイントを選ぶと、その原稿を出す', async () => {
    mockDeck()
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: '表示する履歴' }),
      '1'
    )

    expect(
      await screen.findByRole('heading', { name: '最初の一枚目' }, RENDERED)
    ).toBeInTheDocument()
    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/artifacts/{artifact_id}/checkpoints/{checkpoint}',
      expect.objectContaining({ params: { path: { artifact_id: ARTIFACT_ID, checkpoint: 1 } } })
    )
  })

  it('前のチェックポイントを読めなかったときは、読み込み中のままにせず、最新に戻れるようにする', async () => {
    mockDeck()
    const latest = mockApiGet.getMockImplementation()!
    mockApiGet.mockImplementation(async (path: string, init: unknown) =>
      path === '/v1/artifacts/{artifact_id}/checkpoints/{checkpoint}'
        ? {
            data: undefined,
            error: { detail: 'not found' },
            response: new Response(null, { status: 404 }),
          }
        : latest(path, init)
    )
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: '表示する履歴' }),
      '1'
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /\d{1,2}:\d{2}の編集を読み込めませんでした/
    )
    await userEvent.click(screen.getByRole('button', { name: '最新に戻る' }))
    expect(
      await screen.findByRole('heading', { name: '直した一枚目' }, RENDERED)
    ).toBeInTheDocument()
  })

  it('スライドを読めなかったときは、欄の中で知らせ、欄を閉じて本文に戻れるようにする', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () => ({
      data: undefined,
      error: { detail: 'not found' },
      response: new Response(null, { status: 404 }),
    }))
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent('スライドを読み込めませんでした')
    await userEvent.click(screen.getByRole('button', { name: 'スライドを閉じる' }))

    expect(useSlideArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('スライドでない教材の ID で開いたときは、原稿を描かずに読めなかったと知らせる', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () =>
      respond({
        id: ARTIFACT_ID,
        title: '操作する',
        current_checkpoint: 1,
        kind: 'html',
        html: '<h2>スライドではない</h2>',
        checkpoints: [{ checkpoint: 1, created_at: '2026-11-29T00:00:00Z' }],
      })
    )
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent('スライドを読み込めませんでした')
  })

  it('次へ進むと、選んでいるスライドの番号が変わる', async () => {
    mockDeck()
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: '次のスライド' }))

    expect(useSlideArtifactPanelStore.getState().slideIndex).toBe(1)
  })

  it('閉じると、開いていたスライドを手放す', async () => {
    mockDeck()
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: 'スライドを閉じる' }))

    expect(useSlideArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('別のスライドを開き直すと、最新のチェックポイントの 1 枚目から出す', () => {
    useSlideArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    useSlideArtifactPanelStore.getState().selectCheckpoint(1)
    useSlideArtifactPanelStore.getState().setSlideIndex(1)
    useSlideArtifactPanelStore.getState().openArtifact('22222222-2222-2222-2222-222222222222')

    expect(useSlideArtifactPanelStore.getState()).toMatchObject({ checkpoint: null, slideIndex: 0 })
  })
})
