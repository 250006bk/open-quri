import { act, render, screen, waitFor, within } from '@testing-library/react'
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

import { useHtmlArtifactPanelStore } from '../stores/htmlArtifactPanelStore'
import { HtmlArtifactPanel } from './HtmlArtifactPanel'

const ARTIFACT_ID = '11111111-1111-1111-1111-111111111111'
const LATEST = '<h1>直した二分探索</h1>'
const FIRST = '<h1>最初の二分探索</h1>'

function respond(data: unknown) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) }
}

function mockArtifact(firstHtml = FIRST) {
  mockApiGet.mockImplementation(async (path: string) =>
    path === '/v1/artifacts/{artifact_id}'
      ? respond({
          id: ARTIFACT_ID,
          title: '二分探索',
          current_checkpoint: 2,
          kind: 'html',
          html: LATEST,
          checkpoints: [
            { checkpoint: 1, created_at: '2026-11-29T00:00:00Z' },
            { checkpoint: 2, created_at: '2026-11-29T00:10:00Z' },
          ],
        })
      : respond({ kind: 'html', checkpoint: 1, html: firstHtml })
  )
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <HtmlArtifactPanel />
    </QueryClientProvider>
  )
}

// 題の欄も同じ title を持つので、枠を選ぶ
async function shownFrame(): Promise<HTMLIFrameElement> {
  const frames = (await screen.findAllByTitle('二分探索')).filter(
    (element) => element instanceof HTMLIFrameElement
  )
  if (frames.length !== 1) throw new Error(`教材の枠が ${frames.length} 個あります`)
  return frames[0]
}

function reportFrom(frame: HTMLIFrameElement, result: unknown) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { source: 'quri-artifact', type: 'report', result },
        source: frame.contentWindow,
        origin: 'null',
      })
    )
  })
}

afterEach(() => {
  useHtmlArtifactPanelStore.getState().close()
  mockApiGet.mockReset()
})

describe('HtmlArtifactPanel', () => {
  it('開いた教材の最新のチェックポイントを、題と一緒に枠に描く', async () => {
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect((await shownFrame()).srcdoc).toContain(LATEST)
    expect(screen.getByText('二分探索')).toBeInTheDocument()
  })

  it('チェックポイントを編集した日時で選べ、前のものを選ぶとその原稿を描く', async () => {
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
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

    await waitFor(async () => expect((await shownFrame()).srcdoc).toContain(FIRST))
  })

  it('教材が知らせた最後の結果を、題の下に出す', async () => {
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()
    const frame = await shownFrame()

    reportFrom(frame, { completed: false, score: 2, maxScore: 5 })
    reportFrom(frame, { completed: true, score: 4, maxScore: 5, detail: '1 問まちがえた' })

    expect(screen.getByText('結果: 完了 · 4 / 5 · 1 問まちがえた')).toBeInTheDocument()
  })

  it('チェックポイントを変えると、前の原稿で知らされた結果を消す', async () => {
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()
    reportFrom(await shownFrame(), { completed: false })
    expect(screen.getByText('結果: 途中')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: '表示する履歴' }), '1')

    await waitFor(async () => expect((await shownFrame()).srcdoc).toContain(FIRST))
    expect(screen.queryByText(/^結果:/)).not.toBeInTheDocument()
  })

  it('原稿が同じチェックポイントに切り替えても、前のチェックポイントで知らされた結果を消す', async () => {
    mockArtifact(LATEST)
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()
    const select = await screen.findByRole('combobox', { name: '表示する履歴' })
    await userEvent.selectOptions(select, '1')
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(2))
    reportFrom(await waitFor(shownFrame), { completed: false })
    expect(await screen.findByText('結果: 途中')).toBeInTheDocument()

    await userEvent.selectOptions(select, '2')

    expect(screen.queryByText(/^結果:/)).not.toBeInTheDocument()
  })

  it('教材を読めなかったときは、欄の中で知らせ、欄を閉じて本文に戻れるようにする', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () => ({
      data: undefined,
      error: { detail: 'not found' },
      response: new Response(null, { status: 404 }),
    }))
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent('HTML教材を読み込めませんでした')
    await userEvent.click(screen.getByRole('button', { name: 'HTML教材を閉じる' }))

    expect(useHtmlArtifactPanelStore.getState().artifactId).toBeNull()
  })

  it('HTML教材でない教材の ID で開いたときは、原稿を描かずに読めなかったと知らせる', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockImplementation(async () =>
      respond({
        id: ARTIFACT_ID,
        title: 'ノート',
        current_checkpoint: 1,
        kind: 'markdown',
        markdown: '## HTML教材ではない\n',
        checkpoints: [{ checkpoint: 1, created_at: '2026-11-29T00:00:00Z' }],
      })
    )
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent('HTML教材を読み込めませんでした')
  })

  it('教材を読めなかったときは、再試行で読み直して描く', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApiGet.mockRejectedValueOnce(new Error('network'))
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await user.click(await screen.findByRole('button', { name: '再試行' }))

    expect((await shownFrame()).srcdoc).toContain(LATEST)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('閉じると、開いていた教材を手放す', async () => {
    mockArtifact()
    useHtmlArtifactPanelStore.getState().openArtifact(ARTIFACT_ID)
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: 'HTML教材を閉じる' }))

    expect(useHtmlArtifactPanelStore.getState().artifactId).toBeNull()
  })
})
