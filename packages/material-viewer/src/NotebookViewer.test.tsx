import { StrictMode, Suspense } from 'react'
import { render, screen, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { NotebookViewer } from './NotebookViewer'

const VALID_NOTEBOOK = {
  cells: [
    {
      cell_type: 'markdown',
      source: ['# Hello'],
      metadata: {},
    },
    {
      cell_type: 'code',
      source: ['print("hello")'],
      metadata: {},
      outputs: [{ output_type: 'stream', text: ['hello\n'] }],
    },
  ],
  metadata: {},
  nbformat: 4,
  nbformat_minor: 0,
}

/** セル数だけを変えた ipynb を作る（復元先・クランプ・観測順の検証用） */
function notebookWithCells(count: number) {
  return {
    ...VALID_NOTEBOOK,
    cells: Array.from({ length: count }, (_, i) => ({
      cell_type: 'markdown',
      source: [`# cell ${i + 1}`],
      metadata: {},
    })),
  }
}

// --- IntersectionObserver / scrollIntoView スタブ ---

let ioCallback: IntersectionObserverCallback | null = null
let ioObservedElements: Element[] = []
let ioConstructorCount = 0
// observe() 時点でコールバックを同期発火させるモード（返り値が isIntersecting）。実 IO も
// observe した要素に初回レコードを必ず配信するため、「復元スクロールより先に観測結果が届いた」
// 状況をこれで再現できる。null なら発火しない。
let ioFireOnObserve: ((observeOrder: number) => boolean) | null = null
let ioOptions: IntersectionObserverInit | null = null

const ioEntry = (target: Element, isIntersecting: boolean) =>
  ({
    target,
    isIntersecting,
    intersectionRatio: isIntersecting ? 1 : 0,
    boundingClientRect: {} as DOMRectReadOnly,
    intersectionRect: {} as DOMRectReadOnly,
    rootBounds: null,
    time: 0,
  }) as IntersectionObserverEntry

function resetIO() {
  ioCallback = null
  ioObservedElements = []
  ioConstructorCount = 0
  ioFireOnObserve = null
  ioOptions = null
  ;(globalThis as Record<string, unknown>).IntersectionObserver = class {
    disconnect = vi.fn()
    unobserve = vi.fn()
    takeRecords = vi.fn()
    root = null
    rootMargin = ''
    thresholds = [] as number[]
    constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      ioConstructorCount++
      ioCallback = cb
      ioOptions = options ?? null
    }
    observe(el: Element) {
      const order = ioObservedElements.length
      ioObservedElements.push(el)
      if (ioFireOnObserve) {
        ioCallback?.([ioEntry(el, ioFireOnObserve(order))], this as unknown as IntersectionObserver)
      }
    }
  }
}

// --- ResizeObserver スタブ ---
// jsdom は ResizeObserver を持たない。既定では入れず（NotebookViewer は「1 回スクロールして
// 復元完了」の経路になる）、再アンカーを検証するテストでだけ install する。
let roCallback: ResizeObserverCallback | null = null
let roObserved: Element[] = []
let roDisconnectCount = 0

function installResizeObserver() {
  roCallback = null
  roObserved = []
  roDisconnectCount = 0
  ;(globalThis as Record<string, unknown>).ResizeObserver = class {
    unobserve = vi.fn()
    constructor(cb: ResizeObserverCallback) {
      roCallback = cb
    }
    observe(el: Element) {
      roObserved.push(el)
    }
    disconnect() {
      roDisconnectCount++
    }
  }
}

function uninstallResizeObserver() {
  delete (globalThis as Record<string, unknown>).ResizeObserver
  roCallback = null
  roObserved = []
  roDisconnectCount = 0
}

/** 復元の解除判定に使う静穏時間（NotebookViewer の RESTORE_SETTLE_MS）を超えて待つ */
const waitForSettle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 250))
  })

// jsdom は scrollIntoView を実装しないため、呼び出し対象（this）と引数を記録するスタブを与える。
// jsdom はレイアウトとスクロールを計算しないので、検証できるのは「正しいセル要素に正しい引数で
// 呼んだか」まで。実際にセル N へ着地するかは実機確認の担当。
let scrollIntoViewCalls: Array<{ target: Element; arg: unknown }> = []

beforeAll(() => {
  Element.prototype.scrollIntoView = function (
    this: Element,
    arg?: boolean | ScrollIntoViewOptions
  ) {
    scrollIntoViewCalls.push({ target: this, arg })
  }
})

const cellAt = (index: number) => document.querySelector(`[data-cell-index="${index}"]`)!

function Wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary fallback={<div>エラーが発生しました</div>}>
        <Suspense fallback={<div>読み込み中...</div>}>{children}</Suspense>
      </ErrorBoundary>
    </QueryClientProvider>
  )
}

describe('NotebookViewer', () => {
  beforeEach(() => {
    scrollIntoViewCalls = []
    resetIO()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ipynb JSON を取得してレンダリングする', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(VALID_NOTEBOOK), { status: 200 })
    )

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument()
    })
  })

  it('読み込み中に Suspense fallback を表示する', () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    expect(screen.getByText('読み込み中...')).toBeInTheDocument()
  })

  it('fetch 失敗時に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })

  it('HTTP エラー時に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Not Found', { status: 404 }))

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })

  it('不正な JSON 形式の場合に ErrorBoundary がエラーを捕捉する', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'not a notebook' }), {
        status: 200,
      })
    )

    render(<NotebookViewer url="/test.ipynb" />, { wrapper: Wrapper })

    await waitFor(() => {
      expect(screen.getByText('エラーが発生しました')).toBeInTheDocument()
    })
  })

  // --- initialCell による復元 / セル位置の観測（issue #1336） ---

  /** セル数 count の notebook を描画し、セル DOM が出そろうまで待つ */
  async function renderNotebook(
    count: number,
    props: { initialCell?: number; onCellChange?: (cell: number) => void } = {}
  ) {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(notebookWithCells(count)), { status: 200 })
    )
    const result = render(<NotebookViewer url="/test.ipynb" {...props} />, { wrapper: Wrapper })
    await waitFor(() => {
      expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument()
      expect(document.querySelectorAll('[data-cell-index]')).toHaveLength(count)
    })
    return result
  }

  it('空セルを除いた描画順でセル番号と metadata.id をDOMへ対応付ける', async () => {
    const notebook = {
      ...VALID_NOTEBOOK,
      cells: [
        { cell_type: 'markdown', source: ['# first'], metadata: { id: 'first' } },
        { cell_type: 'markdown', source: [], metadata: { id: 'empty' } },
        { cell_type: 'markdown', source: ['# third'], metadata: { id: 'third' } },
      ],
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(notebook), { status: 200 })
    )

    render(<NotebookViewer url="/test.ipynb" onCellChange={vi.fn()} />, { wrapper: Wrapper })

    await waitFor(() => expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-cell-index]')).toHaveLength(2)
    expect(cellAt(1)).toHaveAttribute('id', 'first')
    expect(cellAt(2)).toHaveAttribute('id', 'third')
  })

  it('source を持たないセル（nbformat v3 の input 等）があってもクラッシュしない', async () => {
    // renderer は source / outputs のどちらかがあれば描画するため、型に反して source を
    // 持たないセルも描画対象に入る。
    const notebook = {
      ...VALID_NOTEBOOK,
      cells: [
        { cell_type: 'markdown', source: ['# first'], metadata: { id: 'first' } },
        {
          cell_type: 'code',
          input: ['print("v3")'],
          metadata: { id: 'legacy' },
          outputs: [{ output_type: 'stream', text: ['v3\n'] }],
        },
        { cell_type: 'markdown', source: ['# third'], metadata: { id: 'third' } },
      ],
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(notebook), { status: 200 })
    )

    render(<NotebookViewer url="/test.ipynb" onCellChange={vi.fn()} />, { wrapper: Wrapper })

    await waitFor(() => expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-cell-index]')).toHaveLength(3)
    expect(cellAt(2)).toHaveAttribute('id', 'legacy')
    expect(cellAt(3)).toHaveAttribute('id', 'third')
  })

  describe('initialCell による復元', () => {
    it('initialCell を渡すと対象セルへ instant スクロールで復元する', async () => {
      await renderNotebook(5, { initialCell: 3 })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(scrollIntoViewCalls[0].target).toBe(cellAt(3))
      expect(scrollIntoViewCalls[0].arg).toEqual({ block: 'start', behavior: 'auto' })
    })

    it('保存セルが総セル数を超える場合は最終セルにクランプして復元する', async () => {
      await renderNotebook(5, { initialCell: 99 })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(scrollIntoViewCalls[0].target).toBe(cellAt(5))
    })

    it('initialCell 未指定では復元スクロールをしない', async () => {
      await renderNotebook(5)

      expect(scrollIntoViewCalls).toHaveLength(0)
    })

    it('initialCell=1 は復元しない（先頭は元から先頭）', async () => {
      await renderNotebook(5, { initialCell: 1 })

      expect(scrollIntoViewCalls).toHaveLength(0)
    })

    it('initialCell が整数でない場合は復元しない', async () => {
      await renderNotebook(5, { initialCell: 2.5 })

      expect(scrollIntoViewCalls).toHaveLength(0)
    })

    it('セルが 0 件でも initialCell 指定でクラッシュせず、復元スクロールもしない', async () => {
      await renderNotebook(0, { initialCell: 3 })

      expect(screen.getByTestId('ipynb-renderer')).toBeInTheDocument()
      expect(scrollIntoViewCalls).toHaveLength(0)
    })
  })

  describe('セル位置の観測', () => {
    it('複数セルが交差しているとき文書順で最初のセルを通知する', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { onCellChange })

      // エントリの並び順に依らないことを確かめるため逆順で渡す
      act(() => {
        ioCallback!(
          [ioEntry(cellAt(3), true), ioEntry(cellAt(2), true)],
          {} as IntersectionObserver
        )
      })

      expect(onCellChange).toHaveBeenLastCalledWith(2)
    })

    it('先頭のセルが画面外へ出ると次に交差しているセルを通知する', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { onCellChange })

      act(() => {
        ioCallback!(
          [ioEntry(cellAt(2), true), ioEntry(cellAt(3), true)],
          {} as IntersectionObserver
        )
      })
      act(() => {
        ioCallback!([ioEntry(cellAt(2), false)], {} as IntersectionObserver)
      })

      expect(onCellChange).toHaveBeenLastCalledWith(3)
    })

    it('復元が完了するまでは観測結果を親に通知しない（復元先が 1 セル目で上書きされない）', async () => {
      const onCellChange = vi.fn()
      ioFireOnObserve = (order) => order === 0
      await renderNotebook(5, { initialCell: 3, onCellChange })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(onCellChange).not.toHaveBeenCalled()
    })

    it('ResizeObserver が無い環境では復元直後に通知が再開する', async () => {
      const onCellChange = vi.fn()
      ioFireOnObserve = (order) => order === 0
      await renderNotebook(5, { initialCell: 3, onCellChange })

      act(() => {
        ioCallback!(
          [ioEntry(cellAt(1), false), ioEntry(cellAt(3), true)],
          {} as IntersectionObserver
        )
      })

      expect(onCellChange).toHaveBeenLastCalledWith(3)
    })

    it('復元しない場合は最初の観測から通知する', async () => {
      const onCellChange = vi.fn()
      ioFireOnObserve = (order) => order === 0
      await renderNotebook(5, { onCellChange })

      expect(onCellChange).toHaveBeenCalledWith(1)
    })

    it('観測領域の上端を内側へ寄せる（直前セルが数 px 残っただけで先頭セル扱いにしない）', async () => {
      // 交差判定はブラウザが行うため、jsdom で確かめられるのは rootMargin を渡すところまで。
      await renderNotebook(3, { onCellChange: vi.fn() })

      expect(ioOptions?.rootMargin).toBe('-64px 0px 0px 0px')
    })

    it('onCellChange 未指定ではセル位置を観測しない', async () => {
      await renderNotebook(5)

      expect(ioConstructorCount).toBe(0)
      expect(ioObservedElements).toHaveLength(0)
    })
  })

  // commit後の高さ変化で復元位置がずれないよう、変化中は復元先へ再アンカーする。
  describe('レイアウト確定までの再アンカー', () => {
    beforeEach(installResizeObserver)
    afterEach(uninstallResizeObserver)

    it('コンテンツの高さが変わると復元先セルへ再アンカーする', async () => {
      await renderNotebook(5, { initialCell: 3 })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(roObserved).toHaveLength(1)

      act(() => {
        roCallback!([], {} as ResizeObserver)
      })

      expect(scrollIntoViewCalls).toHaveLength(2)
      expect(scrollIntoViewCalls[1].target).toBe(cellAt(3))
      expect(scrollIntoViewCalls[1].arg).toEqual({ block: 'start', behavior: 'auto' })
    })

    it('高さが変わっている間は観測を親に通知しない', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { initialCell: 3, onCellChange })

      act(() => {
        roCallback!([], {} as ResizeObserver)
      })
      act(() => {
        ioCallback!([ioEntry(cellAt(1), true)], {} as IntersectionObserver)
      })

      expect(onCellChange).not.toHaveBeenCalled()
    })

    it.each(['wheel', 'touchstart', 'pointerdown'])(
      '利用者が %s で操作を始めたら再アンカーを中止し、現在位置の保存を再開する',
      async (eventType) => {
        const onCellChange = vi.fn()
        await renderNotebook(5, { initialCell: 3, onCellChange })
        const scrollContainer = cellAt(1).closest('.overflow-auto')!

        act(() => {
          scrollContainer.dispatchEvent(new Event(eventType, { bubbles: true }))
          ioCallback!([ioEntry(cellAt(4), true)], {} as IntersectionObserver)
        })

        expect(scrollIntoViewCalls).toHaveLength(1)
        expect(roDisconnectCount).toBe(1)
        expect(onCellChange).toHaveBeenCalledWith(4)
      }
    )

    it('セル内にフォーカスがある状態のスクロールキーでも再アンカーを中止する', async () => {
      // 実経路の keydown はフォーカス要素からコンテナのリスナーへバブルして届くため、
      // セル要素から dispatch する。
      const onCellChange = vi.fn()
      await renderNotebook(5, { initialCell: 3, onCellChange })

      act(() => {
        cellAt(1).dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }))
        ioCallback!([ioEntry(cellAt(4), true)], {} as IntersectionObserver)
      })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(roDisconnectCount).toBe(1)
      expect(onCellChange).toHaveBeenCalledWith(4)
    })

    it('スクロールしないキーでは再アンカーを中止しない', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { initialCell: 3, onCellChange })

      act(() => {
        cellAt(1).dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
        roCallback!([], {} as ResizeObserver)
        ioCallback!([ioEntry(cellAt(4), true)], {} as IntersectionObserver)
      })

      expect(scrollIntoViewCalls).toHaveLength(2)
      expect(roDisconnectCount).toBe(0)
      expect(onCellChange).not.toHaveBeenCalled()
    })

    it('高さの変化が止まると復元が解除され、以降の観測が通知される', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { initialCell: 3, onCellChange })

      act(() => {
        roCallback!([], {} as ResizeObserver)
      })
      await waitForSettle()

      act(() => {
        ioCallback!([ioEntry(cellAt(3), true)], {} as IntersectionObserver)
      })

      expect(onCellChange).toHaveBeenCalledWith(3)
    })

    it('アンマウントすると再アンカー監視を止める（Observer とタイマーを残さない）', async () => {
      const { unmount } = await renderNotebook(5, { initialCell: 3 })

      expect(scrollIntoViewCalls).toHaveLength(1)
      expect(roDisconnectCount).toBe(0)

      unmount()

      expect(roDisconnectCount).toBe(1)
      // 静穏タイマー・デッドラインが生き残っていれば、この待ち時間の中で再アンカーが走る
      await waitForSettle()
      expect(scrollIntoViewCalls).toHaveLength(1)
    })

    it('復元の完了前に ref が付け直されても復元をやり直す（監視停止で復元を打ち切らない）', async () => {
      // StrictMode は ref を attach → detach → attach と二重に呼ぶ。detach 時に復元まで完了
      // 扱いにすると 2 回目の attach で復元がスキップされ、初期表示が先頭に張り付く。
      // fetch を waitFor で待つ描画では、二重呼び出しが最初の attach と別タスク（passive effect の
      // flush）で走る。間が静穏時間を超えると復元が正しく完了してから付け直しになり、検証が
      // 成り立たない（open-quri#180）。キャッシュ済みの notebook を描画し、attach から付け直しまでを
      // render の act 内で同期的に済ませる。
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <Suspense fallback={null}>{children}</Suspense>
        </QueryClientProvider>
      )
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify(notebookWithCells(5)), { status: 200 })
      )
      const warmUp = render(<NotebookViewer url="/test.ipynb" />, { wrapper })
      await waitFor(() => {
        expect(document.querySelectorAll('[data-cell-index]')).toHaveLength(5)
      })
      warmUp.unmount()

      render(
        <StrictMode>
          <NotebookViewer url="/test.ipynb" initialCell={3} />
        </StrictMode>,
        { wrapper }
      )

      // キャッシュから同期描画されたこと（待たずにセル DOM がそろっている）を前提として確かめる
      expect(globalThis.fetch).toHaveBeenCalledTimes(1)
      expect(document.querySelectorAll('[data-cell-index]')).toHaveLength(5)
      expect(scrollIntoViewCalls.length).toBeGreaterThanOrEqual(2)
      for (const call of scrollIntoViewCalls) {
        expect(call.target).toBe(cellAt(3))
      }
    })

    it('高さが変わり続けても一定時間で復元を解除し、保存が再開する', async () => {
      const onCellChange = vi.fn()
      await renderNotebook(5, { initialCell: 3, onCellChange })

      // 変化を出し続けると静穏時間による解除判定は毎回先送りされる
      const keepResizing = setInterval(() => {
        act(() => {
          roCallback!([], {} as ResizeObserver)
        })
      }, 10)
      try {
        await waitFor(
          () => {
            act(() => {
              ioCallback!([ioEntry(cellAt(3), true)], {} as IntersectionObserver)
            })
            expect(onCellChange).toHaveBeenCalledWith(3)
          },
          { timeout: 4000 }
        )
      } finally {
        clearInterval(keepResizing)
      }
    })
  })

  describe('タブ切替（ウィンドウ再フォーカス）', () => {
    it('再フォーカスで notebook を再フェッチしない（再レンダリングで復元位置が失われるのを防ぐ）', async () => {
      await renderNotebook(5, { onCellChange: vi.fn() })
      expect(globalThis.fetch).toHaveBeenCalledTimes(1)

      // useSuspenseQuery は staleTime を既定 1 秒に引き上げるため、実際の閲覧（1 秒以上見てから
      // タブを離れる）と同じく stale になるまで待ってから再フォーカスを模擬する。
      try {
        await new Promise((r) => setTimeout(r, 1100))
        act(() => {
          focusManager.setFocused(false)
          focusManager.setFocused(true)
        })
        // 再フェッチは非同期に始まるため、1 tick 待ってから「起きていない」ことを確認する
        await act(async () => {
          await new Promise((r) => setTimeout(r, 50))
        })
        expect(globalThis.fetch).toHaveBeenCalledTimes(1)
      } finally {
        // focusManager はモジュール横断のシングルトンなので必ず既定（実際の visibility 判定）へ戻す
        focusManager.setFocused(undefined)
      }
    })
  })
})
