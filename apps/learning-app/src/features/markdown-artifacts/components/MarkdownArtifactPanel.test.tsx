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

import { useMarkdownArtifactPanelStore } from '../stores/markdownArtifactPanelStore'
import { MarkdownArtifactPanel } from './MarkdownArtifactPanel'

const ARTIFACT_ID = '11111111-1111-1111-1111-111111111111'

function respond(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) }
}

function mockArtifact() {
  mockApiGet.mockImplementation(async (path: string) =>
    path === '/v1/artifacts/{artifact_id}'
      ? respond({
          id: ARTIFACT_ID,
          title: '二分探索のしくみ',
          current_checkpoint: 2,
          kind: 'markdown',
          markdown: '## 直した説明\n\n範囲を半分にする。\n',
          checkpoints: [
            { checkpoint: 1, created_at: '2026-11-29T00:00:00Z' },
            { checkpoint: 2, created_at: '2026-11-29T00:10:00Z' },
          ],
        })
      : respond({ kind: 'markdown', checkpoint: 1, markdown: '## 最初の説明\n' })
  )
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MarkdownArtifactPanel />
    </QueryClientProvider>
  )
}

afterEach(() => {
  useMarkdownArtifactPanelStore.getState().close()
  mockApiGet.mockReset()
})

describe('MarkdownArtifactPanel', () => {
  it('開いた教材の最新のチェックポイントを、題と一緒に読み物として描く', async () => {
    mockArtifact()
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('heading', { name: '直した説明' })).toBeInTheDocument()
    expect(screen.getByText('範囲を半分にする。')).toBeInTheDocument()
    expect(screen.getByText('二分探索のしくみ')).toBeInTheDocument()
  })

  it('チェックポイントを編集した日時で選べ、前のものを選ぶとその原稿を描く', async () => {
    mockArtifact()
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()
    const select = await screen.findByRole('combobox', { name: '表示する履歴' })

    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent)
    ).toEqual([
      expect.stringMatching(/^(\d{1,2}\/\d{1,2} )?\d{2}:\d{2}$/),
      expect.stringMatching(/^(\d{1,2}\/\d{1,2} )?\d{2}:\d{2}（最新）$/),
    ])
    await userEvent.selectOptions(select, '1')

    expect(await screen.findByRole('heading', { name: '最初の説明' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '直した説明' })).not.toBeInTheDocument()
  })

  it('前のチェックポイントを読めなかったときは知らせ、最新に戻れるようにする', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockArtifact()
    const latest = mockApiGet.getMockImplementation()!
    mockApiGet.mockImplementation(async (path: string, init: unknown) =>
      path === '/v1/artifacts/{artifact_id}'
        ? latest(path, init)
        : {
            data: undefined,
            error: { detail: 'not found' },
            response: new Response(null, { status: 404 }),
          }
    )
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: '表示する履歴' }),
      '1'
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('の編集を読み込めませんでした。')
    await userEvent.click(screen.getByRole('button', { name: '最新に戻る' }))

    expect(await screen.findByRole('heading', { name: '直した説明' })).toBeInTheDocument()
  })

  it('教材を読めなかったときは、欄の中で知らせ、欄を閉じて本文に戻れるようにする', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () => ({
      data: undefined,
      error: { detail: 'not found' },
      response: new Response(null, { status: 404 }),
    }))
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'テキスト教材を読み込めませんでした。'
    )
    await userEvent.click(screen.getByRole('button', { name: 'テキスト教材を閉じる' }))

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('テキスト教材でない教材の ID で開いたときは、原稿を描かずに読めなかったと知らせる', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () =>
      respond({
        id: ARTIFACT_ID,
        title: '第1週',
        current_checkpoint: 1,
        kind: 'slides',
        markdown: '## スライドの原稿\n',
        checkpoints: [{ checkpoint: 1, created_at: '2026-11-29T00:00:00Z' }],
      })
    )
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'テキスト教材を読み込めませんでした。'
    )
    expect(screen.queryByRole('heading', { name: 'スライドの原稿' })).not.toBeInTheDocument()
  })

  it('閉じると、開いていた教材を手放す', async () => {
    mockArtifact()
    useMarkdownArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: 'テキスト教材を閉じる' }))

    expect(useMarkdownArtifactPanelStore.getState().artifactId).toBeNull()
  })
})
