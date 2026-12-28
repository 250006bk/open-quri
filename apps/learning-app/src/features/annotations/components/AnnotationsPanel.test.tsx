import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AnnotationsPanel, type AnnotationsPanelProps } from './AnnotationsPanel'
import type { AnnotationViewer, NoteSaveStatus, NoteView } from '../types'

const pdfViewer: AnnotationViewer = { kind: 'pdf', documentId: 'doc-ja', pageCount: 12 }

function note(overrides: Partial<NoteView> & Pick<NoteView, 'id'>): NoteView {
  return {
    body: `本文 ${overrides.id}`,
    page: { documentId: 'doc-ja', pageNumber: 1 },
    createdAt: '2026-11-01T00:00:00Z',
    saveStatus: 'idle',
    ...overrides,
  }
}

function renderPanel(props: Partial<AnnotationsPanelProps> = {}) {
  const handlers = {
    onSortOrderChange: vi.fn(),
    onCreateNote: vi.fn(() => 'created'),
    onNoteChange: vi.fn(),
    onNoteBlur: vi.fn(),
    onNoteDelete: vi.fn(),
    onPageJump: vi.fn(),
  }
  const panel = (panelProps: Partial<AnnotationsPanelProps>) => (
    <AnnotationsPanel
      viewer={pdfViewer}
      notes={[]}
      sortOrder="newest"
      {...handlers}
      {...panelProps}
    />
  )
  const { rerender } = render(panel(props))
  return {
    ...handlers,
    rerender: (next: Partial<AnnotationsPanelProps>) => rerender(panel(next)),
  }
}

const noteFields = () => screen.getAllByRole('textbox', { name: '付箋' })
const createButton = () => screen.getByRole('button', { name: '付箋を作成' })

/** 欄の aria-describedby の先頭の ID が指す要素。保存の状態が変わると読み上げられる */
function statusOf(field: HTMLElement) {
  const [statusId] = (field.getAttribute('aria-describedby') ?? '').split(' ')
  const status = document.getElementById(statusId)
  expect(screen.getAllByRole('status')).toContain(status)
  return status as HTMLElement
}

describe('AnnotationsPanel の一覧', () => {
  it('本文を入力欄で表示し、編集ボタンを押さずに書き換えられる', async () => {
    const user = userEvent.setup()
    const { onNoteChange } = renderPanel({ notes: [note({ id: 'n1', body: 'あ' })] })

    await user.type(noteFields()[0], 'い')

    expect(onNoteChange).toHaveBeenLastCalledWith('n1', 'あい')
    expect(screen.queryByRole('button', { name: /編集|保存/ })).toBeNull()
  })

  it('記号・HTML のような文字列・改行を、装飾せず書いたとおりに表示する', () => {
    const body = '# 見出し\n**太字** <b>文字</b> https://example.com'
    renderPanel({ notes: [note({ id: 'n1', body })] })

    expect(noteFields()[0]).toHaveValue(body)
    expect(document.querySelector('b, strong, h1, a')).toBeNull()
  })

  it('入力欄の文字の方向を本文の言語に合わせ（dir="auto"）、UI の言語では読み上げない（lang=""）', () => {
    renderPanel({ notes: [note({ id: 'n1' })] })

    expect(noteFields()[0]).toHaveAttribute('dir', 'auto')
    expect(noteFields()[0]).toHaveAttribute('lang', '')
  })

  it('Esc を押すと欄からフォーカスが外れ、教材ページを閉じる処理には使われない', async () => {
    const user = userEvent.setup()
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'n1' })] })
    const windowEsc = vi.fn()
    const listener = (e: KeyboardEvent) => windowEsc(e.defaultPrevented)
    window.addEventListener('keydown', listener)

    await user.click(noteFields()[0])
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', listener)

    expect(noteFields()[0]).not.toHaveFocus()
    expect(onNoteBlur).toHaveBeenCalledWith('n1')
    expect(windowEsc).toHaveBeenCalledWith(true)
  })

  it('ページ順ではページ番号の順に並べる', () => {
    renderPanel({
      sortOrder: 'page',
      notes: [
        note({ id: 'p9', body: 'p9', page: { documentId: 'doc-ja', pageNumber: 9 } }),
        note({ id: 'p2', body: 'p2', page: { documentId: 'doc-ja', pageNumber: 2 } }),
      ],
    })

    expect(noteFields().map((f) => (f as HTMLTextAreaElement).value)).toEqual(['p2', 'p9'])
  })

  it('メモがないときは案内を表示し、「付箋を作成」ボタンも残す', () => {
    renderPanel({ notes: [] })

    expect(screen.getByText('この教材のメモはまだありません')).toBeInTheDocument()
    expect(createButton()).toBeInTheDocument()
  })
})

describe('AnnotationsPanel の読み込み', () => {
  it('読み込み中は、メモがないときの案内ではなく「読み込み中…」を表示する', () => {
    renderPanel({ loading: true })

    expect(screen.getByText('読み込み中…')).toBeInTheDocument()
    expect(screen.queryByText('この教材のメモはまだありません')).toBeNull()
    expect(createButton()).toBeInTheDocument()
  })

  it('読み込めなかったときも、この画面で書いた付箋はカードで表示する', () => {
    renderPanel({ loadFailed: true, notes: [note({ id: 'n1', body: '読み込み失敗の後に書いた' })] })

    expect(
      screen.getByText('メモを読み込めませんでした。時間をおいて開き直してください')
    ).toBeInTheDocument()
    expect(noteFields()[0]).toHaveValue('読み込み失敗の後に書いた')
  })
})

describe('AnnotationsPanel の並び順', () => {
  it('PDF では並び順のプルダウンで新着順とページ順を選べ、今の並び順を表示する', async () => {
    const user = userEvent.setup()
    const { onSortOrderChange } = renderPanel({ notes: [note({ id: 'n1' })] })
    const trigger = screen.getByRole('button', { name: '並び順: 新着順' })

    await user.click(trigger)
    expect(screen.getByRole('menuitemradio', { name: '新着順' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    await user.click(screen.getByRole('menuitemradio', { name: 'ページ順' }))

    expect(onSortOrderChange).toHaveBeenCalledWith('page')
  })

  it('PDF ではメモがまだなくても並び順のプルダウンを表示する（最初の付箋を作ったときに欄の位置がずれないように）', () => {
    renderPanel({ notes: [] })

    expect(screen.getByRole('button', { name: '並び順: 新着順' })).toBeInTheDocument()
  })

  it('Notebook では並び順のプルダウンを表示しない', () => {
    renderPanel({ viewer: { kind: 'notebook' }, notes: [note({ id: 'n1', page: null })] })

    expect(screen.queryByRole('button', { name: /並び順/ })).toBeNull()
  })
})

describe('AnnotationsPanel のページ表示', () => {
  it('範囲内のページ表示はキーボードで押せて、そのページ番号で onPageJump を呼ぶ', async () => {
    const user = userEvent.setup()
    const { onPageJump } = renderPanel({
      notes: [note({ id: 'n1', page: { documentId: 'doc-ja', pageNumber: 12 } })],
    })
    const chip = screen.getByRole('button', { name: 'p.12 へ移動' })

    chip.focus()
    await user.keyboard('{Enter}')

    expect(chip).toHaveTextContent('p.12')
    expect(onPageJump).toHaveBeenCalledWith(12)
  })

  it('範囲外のページは、最終ページの番号に置き換えず、押せない状態で表示する', () => {
    renderPanel({ notes: [note({ id: 'n1', page: { documentId: 'doc-ja', pageNumber: 30 } })] })

    expect(screen.getByText('p.30（今の教材にはこのページがありません）')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /p\.\d+ へ移動/ })).toBeNull()
  })

  it('ページ参照のない付箋（Notebook）ではページ表示を出さない', () => {
    renderPanel({ viewer: { kind: 'notebook' }, notes: [note({ id: 'n1', page: null })] })

    expect(screen.queryByText(/^p\./)).toBeNull()
  })

  it('カードの中は本文、ページ表示、削除ボタンの順に並ぶ（読み上げと Tab の順）', () => {
    renderPanel({ notes: [note({ id: 'n1', page: { documentId: 'doc-ja', pageNumber: 3 } })] })

    const body = noteFields()[0]
    const chip = screen.getByRole('button', { name: 'p.3 へ移動' })
    const deleteButton = screen.getByRole('button', { name: '付箋を削除' })

    expect(body.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      chip.compareDocumentPosition(deleteButton) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('総ページ数の読み込み中は、ページ番号だけを押せない状態で表示する', () => {
    renderPanel({
      viewer: { kind: 'pdf', documentId: 'doc-ja', pageCount: null },
      notes: [note({ id: 'n1', page: { documentId: 'doc-ja', pageNumber: 3 } })],
    })

    expect(screen.getByText('p.3')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'p.3 へ移動' })).toBeNull()
  })
})

describe('AnnotationsPanel の削除', () => {
  it('確認で「削除」を選んだときだけ onNoteDelete を呼び、フォーカスを「付箋を作成」ボタンへ移す', async () => {
    const user = userEvent.setup()
    const { onNoteDelete } = renderPanel({ notes: [note({ id: 'n1' })] })

    await user.click(screen.getByRole('button', { name: '付箋を削除' }))
    expect(onNoteDelete).not.toHaveBeenCalled()
    const dialog = screen.getByRole('dialog', { name: 'この付箋を削除しますか？' })
    await user.click(within(dialog).getByRole('button', { name: '削除' }))

    expect(onNoteDelete).toHaveBeenCalledWith('n1')
    expect(screen.queryByRole('dialog')).toBeNull()
    // 実際のアプリでは、付箋は DELETE の応答の後に一覧から消える。まだ残っている間でも、これから消えるカードではなく作成ボタンへフォーカスを移す
    expect(createButton()).toHaveFocus()
  })

  it.each([
    [
      '取り消す',
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'キャンセル' })),
    ],
    ['Esc で閉じる', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('確認を%sと付箋を削除せず、フォーカスを削除ボタンへ戻す', async (_, close) => {
    const user = userEvent.setup()
    const { onNoteDelete } = renderPanel({ notes: [note({ id: 'n1' })] })
    const deleteButton = screen.getByRole('button', { name: '付箋を削除' })

    await user.click(deleteButton)
    await close(user)

    expect(onNoteDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(deleteButton).toHaveFocus()
  })

  it('削除ボタンはキーボードで押せる', async () => {
    const user = userEvent.setup()
    renderPanel({ notes: [note({ id: 'n1' })] })

    screen.getByRole('button', { name: '付箋を削除' }).focus()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('dialog', { name: 'この付箋を削除しますか？' })).toBeInTheDocument()
  })
})

describe('AnnotationsPanel の保存の状態', () => {
  it.each<[NoteSaveStatus, string]>([
    ['unreachable', '保存できていません。保存できるようになると自動で保存します'],
    ['deleted', 'この付箋は削除されたため、保存できません'],
    ['cannot_create', 'この教材を閲覧できなくなったため、新しい付箋を作れません'],
    ['forbidden', '付箋を保存する権限がありません'],
    ['invalid', '内容が正しくないため、保存できません'],
    ['limit_reached', 'メモの上限に達しました'],
  ])('%s のときは「%s」を表示し、読み上げの対象にする', (saveStatus, message) => {
    renderPanel({ notes: [note({ id: 'n1', saveStatus })] })

    expect(statusOf(noteFields()[0])).toHaveTextContent(message)
  })
})

describe('AnnotationsPanel の本文の上限', () => {
  it('10000 字を超えると、超えたことと超過した字数を表示し、本文は切り捨てない', () => {
    const body = 'あ'.repeat(10003)
    renderPanel({ notes: [note({ id: 'n1', body })] })

    expect(statusOf(noteFields()[0])).toHaveTextContent('10000字を超えているため保存できません')
    expect(screen.getByText('（3字超過）')).toBeInTheDocument()
    expect(noteFields()[0]).toHaveAccessibleDescription(/3字超過/)
    expect(noteFields()[0]).toHaveValue(body)
    expect(noteFields()[0]).toHaveAttribute('aria-invalid', 'true')
  })

  it('ちょうど 10000 字なら超過として扱わない', () => {
    renderPanel({ notes: [note({ id: 'n1', body: 'あ'.repeat(10000) })] })

    expect(statusOf(noteFields()[0])).toBeEmptyDOMElement()
    expect(noteFields()[0]).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('超えている間に字数が変わっても、読み上げの対象の文は変えない（1 字ごとに読み上げないように）', () => {
    const { rerender } = renderPanel({ notes: [note({ id: 'n1', body: 'あ'.repeat(10003) })] })
    const before = statusOf(noteFields()[0]).textContent

    rerender({ notes: [note({ id: 'n1', body: 'あ'.repeat(10004) })] })

    expect(statusOf(noteFields()[0]).textContent).toBe(before)
    expect(screen.getByText('（4字超過）')).toBeInTheDocument()
  })

  it('字数はコードポイントで数え、サロゲートペアの絵文字を含む 10000 字は超過にしない', () => {
    renderPanel({ notes: [note({ id: 'n1', body: `${'あ'.repeat(9999)}😀` })] })

    expect(statusOf(noteFields()[0])).toBeEmptyDOMElement()
  })

  it('超過は保存の失敗より優先して表示する（超えている間は保存しないため）', () => {
    renderPanel({
      notes: [note({ id: 'n1', body: 'あ'.repeat(10001), saveStatus: 'unreachable' })],
    })

    expect(statusOf(noteFields()[0])).toHaveTextContent('10000字を超えているため保存できません')
    expect(statusOf(noteFields()[0])).not.toHaveTextContent('保存できていません')
  })
})

describe('AnnotationsPanel の付箋の作成', () => {
  /** 呼び出し側の代わり。onCreateNote が呼ばれたら、空の付箋を一覧に追加する */
  function CreateHarness({
    onCreateNote,
    loading = false,
  }: {
    onCreateNote: () => void
    loading?: boolean
  }) {
    const [notes, setNotes] = useState(loading ? [] : [note({ id: 'n1', body: '前の付箋' })])
    return (
      <AnnotationsPanel
        viewer={pdfViewer}
        notes={notes}
        sortOrder="newest"
        onSortOrderChange={() => {}}
        onCreateNote={() => {
          onCreateNote()
          setNotes((prev) => [
            ...prev,
            note({
              id: 'created',
              body: '',
              page: { documentId: 'doc-ja', pageNumber: 3 },
              createdAt: '2026-11-02T00:00:00Z',
            }),
          ])
          return 'created'
        }}
        onNoteChange={() => {}}
        onNoteBlur={() => {}}
        onNoteDelete={() => {}}
        onPageJump={() => {}}
        loading={loading}
      />
    )
  }

  it('「付箋を作成」を押すと、ページ表示と削除ボタンのあるカードが増え、すぐに書ける', async () => {
    const user = userEvent.setup()
    const onCreateNote = vi.fn()
    render(<CreateHarness onCreateNote={onCreateNote} />)

    await user.click(createButton())

    expect(onCreateNote).toHaveBeenCalledTimes(1)
    expect(noteFields()).toHaveLength(2)
    expect(noteFields()[0]).toHaveValue('')
    expect(noteFields()[0]).toHaveFocus()
    expect(screen.getByRole('button', { name: 'p.3 へ移動' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '付箋を削除' })).toHaveLength(2)
    expect(createButton()).toBeInTheDocument()
  })

  it('一覧の読み込み中でも、「付箋を作成」を押すと空のカードが増え、すぐに書ける', async () => {
    const user = userEvent.setup()
    const onCreateNote = vi.fn()
    const { rerender } = render(<CreateHarness onCreateNote={onCreateNote} loading />)

    await user.click(createButton())

    const field = screen.getByRole('textbox', { name: '付箋' })
    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(screen.getByText('読み込み中…')).toBeInTheDocument()

    rerender(<CreateHarness onCreateNote={onCreateNote} />)

    expect(field).toHaveFocus()
    expect(screen.queryByText('読み込み中…')).toBeNull()
  })
})

describe('AnnotationsPanel の空の付箋から離れる操作', () => {
  it('別のタブやアプリへ切り替えただけでは、空の付箋を離れたとみなさない', () => {
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'n1', body: '' })] })
    const [field] = noteFields()
    field.focus()

    // ウィンドウがフォーカスを失うと、欄が activeElement のまま blur が発生する
    fireEvent.blur(field)
    expect(onNoteBlur).not.toHaveBeenCalled()

    field.blur()
    expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('n1')
  })

  it('別のタブへ切り替えたとき、本文のある付箋はすぐに保存できるよう onNoteBlur を呼ぶ', () => {
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'n1', body: 'あ' })] })
    const [field] = noteFields()
    field.focus()

    fireEvent.blur(field)

    expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('n1')
  })

  it('ほかの付箋のボタンを押して離れるときは、クリックが処理されてから空の付箋を離れたとみなす', async () => {
    const user = userEvent.setup()
    const { onNoteBlur } = renderPanel({
      notes: [
        note({ id: 'empty', body: '', createdAt: '2026-11-02T00:00:00Z' }),
        note({ id: 'n1', body: 'あ' }),
      ],
    })
    await user.click(noteFields()[0])
    const deleteButton = screen.getAllByRole('button', { name: '付箋を削除' })[1]

    await user.pointer({ keys: '[MouseLeft>]', target: deleteButton })
    expect(onNoteBlur).not.toHaveBeenCalled()
    await user.pointer({ keys: '[/MouseLeft]', target: deleteButton })

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await waitFor(() => expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('empty'))
  })

  it('フォーカスのある空の付箋で削除ボタンを押すと、確認を表示せずに離れたとみなす', async () => {
    const user = userEvent.setup()
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'empty', body: '' })] })
    await user.click(noteFields()[0])

    await user.click(screen.getByRole('button', { name: '付箋を削除' }))

    await waitFor(() => expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('empty'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('右クリックで離れるときは mouseup が発生しないので、待たずに離れたとみなす', () => {
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'empty', body: '' })] })
    const [field] = noteFields()
    field.focus()

    fireEvent.mouseDown(document.body, { button: 2 })
    act(() => field.blur())

    expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('empty')
  })

  it.each(['contextmenu', 'dragend'])(
    'ボタンを押した後、mouseup の代わりに %s が発生しても、離れたとみなす',
    async (type) => {
      const { onNoteBlur } = renderPanel({ notes: [note({ id: 'empty', body: '' })] })
      const [field] = noteFields()
      field.focus()

      fireEvent.mouseDown(document.body)
      act(() => field.blur())
      fireEvent(document.body, new Event(type, { bubbles: true }))
      await waitFor(() => expect(onNoteBlur).toHaveBeenCalledExactlyOnceWith('empty'))

      field.focus()
      act(() => field.blur())
      expect(onNoteBlur).toHaveBeenCalledTimes(2)
    }
  )

  it('ボタンを離す前に欄へフォーカスが戻ったら、続きを書けるよう離れたとみなさない', async () => {
    const { onNoteBlur } = renderPanel({ notes: [note({ id: 'empty', body: '' })] })
    const [field] = noteFields()
    field.focus()

    fireEvent.mouseDown(document.body)
    act(() => field.blur())
    field.focus()
    fireEvent.mouseUp(document.body)
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(onNoteBlur).not.toHaveBeenCalled()
  })
})
