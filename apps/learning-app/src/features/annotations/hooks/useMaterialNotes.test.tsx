// @vitest-environment-options {"url":"http://localhost"}

import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { components } from '@quri/contracts/types'
import { annotationsHandlers, resetAnnotationsState } from '@/mocks/handlers/annotations'
import { materialsHandlers } from '@/mocks/handlers/materials'
import { TestApiProvider } from '@/test/api-test-utils'
import { AnnotationsPanel } from '../components/AnnotationsPanel'
import { useNoteSortOrderStore } from '../stores/noteSortOrderStore'
import type { AnnotationViewer } from '../types'
import { useMaterialNotes } from './useMaterialNotes'

type Annotation = components['schemas']['Annotation']

const PDF_MATERIAL = 'llm-2026s-lecture-01-mat-1'
const PDF_DOCUMENT = `${PDF_MATERIAL}-ja`
const OTHER_PDF_MATERIAL = 'llm-2026s-lecture-01-mat-pdf-2'
const PDF_VIEWER: AnnotationViewer = { kind: 'pdf', documentId: PDF_DOCUMENT, pageCount: 12 }

const ID_1 = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const ID_2 = '7c9e6679-7425-40de-944b-e07fc1f90ae8'

// テストでは周期を短くする（1 秒・3 秒のときの動作は noteAutosave の単体テストで確かめている）
const TIMING = { idleMs: 50, intervalMs: 150 }

const server = setupServer(...annotationsHandlers, ...materialsHandlers)
let requests: string[] = []

const count = (method: string) => requests.filter((r) => r.startsWith(`${method} `)).length

async function seed(materialId: string, id: string, body: string, pageNumber?: number) {
  await fetch(`/v1/materials/${materialId}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id,
      body,
      ...(pageNumber && { page: { document_id: `${materialId}-ja`, page_number: pageNumber } }),
    }),
  })
}

async function serverNotes(materialId: string): Promise<Annotation[]> {
  return (await fetch(`/v1/materials/${materialId}/annotations`)).json()
}

function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [queryClient] = useState(
    () => client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } })
  )
  return (
    <QueryClientProvider client={queryClient}>
      <TestApiProvider useTestClientForQueries>{children}</TestApiProvider>
    </QueryClientProvider>
  )
}

type HarnessProps = {
  onNoteCreated?: () => void
  label?: string
}

/** 教材閲覧ページの代わりに、フックの戻り値をそのままパネルへ渡す */
function Harness({ onNoteCreated, label = 'tab' }: HarnessProps) {
  const notes = useMaterialNotes({
    materialId: PDF_MATERIAL,
    viewer: PDF_VIEWER,
    getCurrentPage: () => ({ documentId: PDF_DOCUMENT, pageNumber: 3 }),
    onNoteCreated,
    timing: TIMING,
  })
  const [leaveResult, setLeaveResult] = useState<string>('')
  return (
    <section aria-label={label}>
      {notes.panel && <AnnotationsPanel {...notes.panel} onPageJump={() => {}} />}
      <button onClick={async () => setLeaveResult(String(await notes.prepareToLeave()))}>
        離れる
      </button>
      <output aria-label="離れてよいか">{leaveResult}</output>
      <button onClick={notes.allowLeave}>確認して離れる</button>
    </section>
  )
}

function renderHarness(props: HarnessProps = {}, client?: QueryClient) {
  return render(
    <Providers client={client}>
      <Harness {...props} />
    </Providers>
  )
}

/** 「付箋を作成」で追加したカードの欄（作成直後にフォーカスが移る） */
async function createNote(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '付箋を作成' }))
  return document.activeElement as HTMLTextAreaElement
}
const noteFields = () => screen.getAllByRole('textbox', { name: '付箋' })

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  requests = []
  server.events.on('request:start', ({ request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname}`)
  })
  useNoteSortOrderStore.setState({ sortOrder: 'newest' })
})
afterEach(() => {
  server.events.removeAllListeners()
  server.resetHandlers()
  resetAnnotationsState()
})
afterAll(() => server.close())

describe('useMaterialNotes の一覧', () => {
  it('開いた教材の付箋だけを表示し、別の教材の付箋は表示しない', async () => {
    await seed(PDF_MATERIAL, ID_1, 'この教材の付箋', 2)
    await seed(OTHER_PDF_MATERIAL, ID_2, '別の教材の付箋', 2)

    renderHarness()

    await waitFor(() => expect(noteFields()).toHaveLength(1))
    expect(noteFields()[0]).toHaveValue('この教材の付箋')
  })

  it('一覧を読み込めなかったときは、メモがないときの案内ではなく、読み込めなかったことを表示する', async () => {
    server.use(
      http.get('/v1/materials/:materialId/annotations', () =>
        HttpResponse.json({ detail: 'error' }, { status: 503 })
      )
    )

    renderHarness()

    expect(
      await screen.findByText('メモを読み込めませんでした。時間をおいて開き直してください')
    ).toBeInTheDocument()
    expect(screen.queryByText('この教材のメモはまだありません')).toBeNull()
  })
})

describe('useMaterialNotes で書く', () => {
  it('新しい付箋の欄に書くと、入力が止まったときに作成し、続けて書くと同じ付箋を更新する（2 つ目は作らず、作成の通知は一度だけで、欄を離れてもカードは残る）', async () => {
    const user = userEvent.setup()
    const onNoteCreated = vi.fn()
    renderHarness({ onNoteCreated })
    await screen.findByText('この教材のメモはまだありません')

    const field = await createNote(user)
    await user.type(field, 'あ')
    await waitFor(() => expect(count('POST')).toBe(1))
    await user.type(field, 'い')
    await waitFor(() => expect(count('PATCH')).toBe(1))
    await user.tab()

    expect(noteFields()).toHaveLength(1)
    expect(noteFields()[0]).toHaveValue('あい')
    const saved = await serverNotes(PDF_MATERIAL)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      body: 'あい',
      page: { document_id: PDF_DOCUMENT, page_number: 3 },
    })
    expect(count('POST')).toBe(1)
    expect(onNoteCreated).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ page: { documentId: PDF_DOCUMENT, pageNumber: 3 } })
    )
  })

  it('既存の付箋を書き換えると、変更後の本文で更新を送る', async () => {
    await seed(PDF_MATERIAL, ID_1, '元の本文', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()[0]).toHaveValue('元の本文'))

    await user.clear(noteFields()[0])
    await user.type(noteFields()[0], '直した本文')
    await user.tab()

    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('直した本文'))
  })

  it('作成と更新を一覧のキャッシュにも反映し、開き直すと再取得しなくても保存した内容を表示する', async () => {
    await seed(PDF_MATERIAL, ID_1, '元の本文', 2)
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    const user = userEvent.setup()
    const { unmount } = renderHarness({}, client)
    await waitFor(() => expect(noteFields()[0]).toHaveValue('元の本文'))

    await user.type(noteFields()[0], 'に追記')
    await user.type(await createNote(user), '新しい付箋')
    unmount()
    renderHarness({}, client)

    await waitFor(() =>
      expect(noteFields().map((field) => (field as HTMLTextAreaElement).value)).toEqual([
        '新しい付箋',
        '元の本文に追記',
      ])
    )
    expect(count('GET')).toBe(1)
  })

  it('改行・記号・HTML のような文字列も、書いたとおりに保存して表示する', async () => {
    const user = userEvent.setup()
    const text = '# 見出し\n<b>文字</b>\nhttps://example.com'
    const { unmount } = renderHarness()
    await screen.findByText('この教材のメモはまだありません')

    await user.type(await createNote(user), '# 見出し{Enter}<b>文字</b>{Enter}https://example.com')
    await user.tab()
    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0]?.body).toBe(text))
    unmount()
    renderHarness()

    await waitFor(() => expect(noteFields()[0]).toHaveValue(text))
  })

  it('内容を変えずに欄に入って離れても、何も送らない', async () => {
    await seed(PDF_MATERIAL, ID_1, '元の本文', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))

    await user.click(noteFields()[0])
    await user.tab()
    await new Promise((resolve) => setTimeout(resolve, 300))

    expect(count('PATCH')).toBe(0)
  })

  it('本文をすべて消しても欄にいる間は付箋を削除せず、離れたときに空なら確認なしで削除する', async () => {
    await seed(PDF_MATERIAL, ID_1, '消す付箋', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))

    await user.clear(noteFields()[0])
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(count('DELETE')).toBe(0)
    expect(count('PATCH')).toBe(0)
    await user.type(noteFields()[0], '書き直し')
    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('書き直し'))

    await user.clear(noteFields()[0])
    await user.tab()

    await waitFor(async () => expect(await serverNotes(PDF_MATERIAL)).toHaveLength(0))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryAllByRole('textbox', { name: '付箋' })).toHaveLength(0)
  })

  it('新着順で 2 番目の付箋を書き換えて欄を離れても、並ぶ位置は変わらない', async () => {
    await seed(PDF_MATERIAL, ID_1, '古い付箋', 2)
    await new Promise((resolve) => setTimeout(resolve, 5))
    await seed(PDF_MATERIAL, ID_2, '新しい付箋', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(2))

    await user.type(noteFields()[1], 'に追記')
    await user.tab()
    await waitFor(async () => {
      const saved = await serverNotes(PDF_MATERIAL)
      expect(saved.find((note) => note.id === ID_1)?.body).toBe('古い付箋に追記')
    })

    expect(noteFields().map((field) => (field as HTMLTextAreaElement).value)).toEqual([
      '新しい付箋',
      '古い付箋に追記',
    ])
  })
})

describe('useMaterialNotes の保存の失敗', () => {
  it('通信エラーなら「保存できていません」と表示し、送れるようになったら自動で保存する', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    // 失敗が 1 回だけだと、表示を確かめる前に、3 秒おき（テストでは 150ms）の送り直しが成功することがある
    let offline = true
    server.use(http.patch('/v1/notes/:noteId', () => (offline ? HttpResponse.error() : undefined)))
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))

    await user.type(noteFields()[0], 'の続き')
    await user.tab()

    expect(
      await screen.findByText('保存できていません。保存できるようになると自動で保存します')
    ).toBeInTheDocument()
    offline = false
    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('元の続き'))
    await waitFor(() => expect(screen.queryByText(/保存できていません/)).toBeNull())
  })

  it('別のタブで削除された付箋（404）は送り直さず、削除されたことを表示して入力を残す', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))
    await fetch(`/v1/notes/${ID_1}`, { method: 'DELETE' })

    await user.type(noteFields()[0], 'に書き足す')
    await user.tab()

    expect(await screen.findByText('この付箋は削除されたため、保存できません')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(count('PATCH')).toBe(1)
    expect(noteFields()[0]).toHaveValue('元に書き足す')
  })

  it('件数の上限（409）で作成できなければ送り直さず、理由を表示して入力を残す', async () => {
    server.use(
      http.post('/v1/materials/:materialId/notes', () =>
        HttpResponse.json(
          { detail: 'error', error_code: 'annotation_limit_reached' },
          { status: 409 }
        )
      )
    )
    const user = userEvent.setup()
    renderHarness()
    await screen.findByText('この教材のメモはまだありません')

    fireEvent.change(await createNote(user), { target: { value: '書きかけ' } })

    expect(await screen.findByText('メモの上限に達しました')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(count('POST')).toBe(1)
    expect(noteFields()[0]).toHaveValue('書きかけ')
  })
})

describe('useMaterialNotes の削除', () => {
  it('削除の確認で「削除」を選ぶと、サーバーからも消える', async () => {
    await seed(PDF_MATERIAL, ID_1, '消す付箋', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))

    await user.click(screen.getByRole('button', { name: '付箋を削除' }))
    await user.click(
      within(screen.getByRole('dialog', { name: 'この付箋を削除しますか？' })).getByRole('button', {
        name: '削除',
      })
    )

    await waitFor(async () => expect(await serverNotes(PDF_MATERIAL)).toHaveLength(0))
    await waitFor(() => expect(screen.queryAllByRole('textbox', { name: '付箋' })).toHaveLength(0))
  })
})

describe('useMaterialNotes の並び順', () => {
  it('並び順は端末に保存した値を使い、切り替えると保存し直す', async () => {
    useNoteSortOrderStore.setState({ sortOrder: 'page' })
    await seed(PDF_MATERIAL, ID_1, '5 ページの付箋', 5)
    await seed(PDF_MATERIAL, ID_2, '2 ページの付箋', 2)
    const user = userEvent.setup()
    renderHarness()

    await waitFor(() =>
      expect(noteFields().map((field) => (field as HTMLTextAreaElement).value)).toEqual([
        '2 ページの付箋',
        '5 ページの付箋',
      ])
    )
    await user.click(screen.getByRole('button', { name: '並び順: ページ順' }))
    await user.click(await screen.findByRole('menuitemradio', { name: '新着順' }))

    expect(useNoteSortOrderStore.getState().sortOrder).toBe('newest')
  })
})

describe('useMaterialNotes で離れる', () => {
  it('作成の応答を受け取れなかった付箋を削除するとき、同じ ID の削除が終わるまでは、ページを離れる前に確認を表示する', async () => {
    let createdId: string | undefined
    let deletedId: string | undefined
    let finishDelete!: () => void
    const waitForDelete = new Promise<void>((resolve) => (finishDelete = resolve))
    server.use(
      http.post('/v1/materials/:materialId/notes', async ({ request }) => {
        const note = (await request.json()) as { id: string }
        createdId = note.id
        return HttpResponse.error()
      }),
      http.delete('/v1/notes/:noteId', async ({ params }) => {
        deletedId = String(params.noteId)
        await waitForDelete
        return new HttpResponse(null, { status: 204 })
      })
    )
    const user = userEvent.setup()
    renderHarness()
    await screen.findByText('この教材のメモはまだありません')

    const field = await createNote(user)
    fireEvent.change(field, { target: { value: '送った本文' } })
    await screen.findByText(/保存できていません/)
    expect(createdId).toEqual(expect.any(String))

    fireEvent.change(field, { target: { value: '' } })
    act(() => field.blur())
    const beforeUnload = new Event('beforeunload', { cancelable: true })
    try {
      await waitFor(() => expect(deletedId).toBe(createdId))
      window.dispatchEvent(beforeUnload)
      expect(beforeUnload.defaultPrevented).toBe(true)
    } finally {
      finishDelete()
    }

    await waitFor(() => expect(screen.queryByRole('textbox', { name: '付箋' })).toBeNull())
    const afterDelete = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(afterDelete)
    expect(afterDelete.defaultPrevented).toBe(false)
  })

  it('保存できていない変更がある間は、ページを離れる前にブラウザの確認を表示する', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    server.use(http.patch('/v1/notes/:noteId', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(unload()).toBe(false)

    await user.type(noteFields()[0], 'の続き')

    expect(unload()).toBe(true)
  })

  it('アプリ内の確認で離れると決めた後は、ブラウザの確認を重ねて表示しない', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    server.use(http.patch('/v1/notes/:noteId', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))
    await user.type(noteFields()[0], 'の続き')

    await user.click(screen.getByRole('button', { name: '確認して離れる' }))
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  it('離れる前に未送信の変更をすぐに送り、保存できれば離れてよいと返す', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    const user = userEvent.setup()
    renderHarness()
    await waitFor(() => expect(noteFields()).toHaveLength(1))

    await user.type(noteFields()[0], 'の続き')
    await user.click(screen.getByRole('button', { name: '離れる' }))

    await waitFor(() => expect(screen.getByLabelText('離れてよいか')).toHaveTextContent('true'))
    expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('元の続き')
  })
})

describe('useMaterialNotes の同時編集', () => {
  it('一覧を取り直すと、保存済みの付箋の更新・削除を反映し、未保存の付箋を残す', async () => {
    await seed(PDF_MATERIAL, ID_1, '更新前', 2)
    await seed(PDF_MATERIAL, ID_2, '削除前', 2)
    const user = userEvent.setup()
    const client = new QueryClient()
    renderHarness({}, client)
    await waitFor(() => expect(noteFields()).toHaveLength(2))

    for (const field of noteFields()) {
      fireEvent.change(field, {
        target: { value: `${(field as HTMLTextAreaElement).value}に追記` },
      })
      fireEvent.blur(field)
    }
    await waitFor(async () =>
      expect((await serverNotes(PDF_MATERIAL)).map((note) => note.body)).toEqual(
        expect.arrayContaining(['更新前に追記', '削除前に追記'])
      )
    )
    await createNote(user)

    await fetch(`/v1/notes/${ID_1}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: '別のタブの本文' }),
    })
    await fetch(`/v1/notes/${ID_2}`, { method: 'DELETE' })
    await act(() => client.refetchQueries())

    await waitFor(() =>
      expect(noteFields().map((field) => (field as HTMLTextAreaElement).value)).toEqual(
        expect.arrayContaining(['別のタブの本文', ''])
      )
    )
    expect(noteFields()).toHaveLength(2)
  })

  it('保存の前に始めた一覧の取得が後から完了しても、保存した付箋を一覧に残す', async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    renderHarness({}, client)
    await screen.findByText('この教材のメモはまだありません')

    let returnOldList!: () => void
    const oldListReady = new Promise<void>((resolve) => (returnOldList = resolve))
    let listRequested = false
    server.use(
      http.get('/v1/materials/:materialId/annotations', async () => {
        listRequested = true
        await oldListReady
        return HttpResponse.json([])
      })
    )
    const refetch = client.refetchQueries()
    try {
      await waitFor(() => expect(listRequested).toBe(true))
      fireEvent.change(await createNote(user), { target: { value: '保存した付箋' } })
      fireEvent.blur(noteFields()[0])
      await waitFor(() => {
        const [list] = client.getQueriesData<Annotation[]>({ type: 'active' })
        expect(list[1]).toMatchObject([{ body: '保存した付箋' }])
      })
    } finally {
      returnOldList()
      await act(() => refetch)
    }

    expect(noteFields()[0]).toHaveValue('保存した付箋')
    const [list] = client.getQueriesData<Annotation[]>({ type: 'active' })
    expect(list[1]).toMatchObject([{ body: '保存した付箋' }])
  })

  it('2 つのタブで同じ付箋を書き換えると、後から保存した内容が残る（後勝ち）', async () => {
    await seed(PDF_MATERIAL, ID_1, '元', 2)
    const user = userEvent.setup()
    render(
      <>
        <Providers>
          <Harness label="タブA" />
        </Providers>
        <Providers>
          <Harness label="タブB" />
        </Providers>
      </>
    )
    const tabA = within(screen.getByRole('region', { name: 'タブA' }))
    const tabB = within(screen.getByRole('region', { name: 'タブB' }))
    await waitFor(() => expect(tabB.getAllByRole('textbox', { name: '付箋' })).toHaveLength(1))

    await user.type(tabA.getByRole('textbox', { name: '付箋' }), 'A')
    await user.tab()
    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('元A'))
    await user.type(tabB.getByRole('textbox', { name: '付箋' }), 'B')
    await user.tab()

    await waitFor(async () => expect((await serverNotes(PDF_MATERIAL))[0].body).toBe('元B'))
  })
})
