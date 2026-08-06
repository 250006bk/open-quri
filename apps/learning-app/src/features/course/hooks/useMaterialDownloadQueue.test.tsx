import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { TestApiProvider } from '@/test/api-test-utils'
import { useMaterialDownloadQueue } from './useMaterialDownloadQueue'

const mockTrackEvent = vi.fn()

vi.mock('@/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

/** fetch の解決をテスト側で握るための deferred */
type Deferred = { url: string; resolve: (value: Response) => void; reject: (reason: Error) => void }

let deferreds: Deferred[] = []
let clickedHrefs: string[] = []
let clickedDownloadFlags: boolean[] = []

function materialDetailResponse(id: string) {
  return new Response(
    JSON.stringify({
      id,
      title: `教材 ${id}`,
      document_type: 'file',
      indexing_status: 'indexed',
      revised_at: '2026-04-01T10:00:00+09:00',
      visible: true,
      downloadable: true,
      display_order: 0,
      content_url: `https://example-bucket.s3.amazonaws.com/${id}.pdf?sig=x`,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  )
}

function wrapper({ children }: { children: ReactNode }) {
  return createElement(TestApiProvider, null, children)
}

function target(id: string) {
  return { id, title: `教材 ${id}` }
}

/** 直近に取得しようとした教材 ID（fetch の URL から拾う） */
function requestedIds() {
  return deferreds.map((d) => d.url.split('/v1/materials/')[1]?.split('?')[0] ?? '')
}

beforeEach(() => {
  deferreds = []
  clickedHrefs = []
  clickedDownloadFlags = []
  vi.clearAllMocks()
  mockTrackEvent.mockReset()
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    (input: RequestInfo | URL) =>
      new Promise<Response>((resolve, reject) => {
        deferreds.push({ url: String((input as Request).url ?? input), resolve, reject })
      })
  )
  // jsdom は実ナビゲーションを行わないため、保存の起動はクリックの発生で観測する
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    clickedHrefs.push(this.href)
    clickedDownloadFlags.push(this.hasAttribute('download'))
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useMaterialDownloadQueue', () => {
  it('続けて押しても同時には走らせず、押した順に 1 件ずつ処理する', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    // 2 件を続けて押す（カードのボタン連打に相当）
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterials([target('mat-b')])
    })

    // 1 件目だけが取得に進み、2 件目は順番待ちで止まっている
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(requestedIds()).toEqual(['mat-a'])
    expect(result.current.downloadStates).toEqual({
      'mat-a': 'downloading',
      'mat-b': 'queued',
    })

    // 1 件目が終わって初めて 2 件目の取得が始まる
    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    expect(requestedIds()).toEqual(['mat-a', 'mat-b'])
    expect(result.current.downloadStates['mat-a']).toBe('done')
    expect(result.current.downloadStates['mat-b']).toBe('downloading')

    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('done'))

    // 取得できた署名付き URL で保存が起動している
    expect(clickedHrefs).toHaveLength(2)
    expect(clickedHrefs[0]).toContain('mat-a.pdf')
    expect(clickedHrefs[1]).toContain('mat-b.pdf')
  })

  it('保存を起動するアンカーに download 属性を付ける（同一オリジンの URL で遷移せず保存にするため）', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })

    // download 属性が無いと、Content-Disposition ヘッダを持たない同一オリジンの
    // URL（dev/モック環境）ではクリックがページ遷移になり、アプリごと破棄される
    await waitFor(() => expect(clickedDownloadFlags).toEqual([true]))
  })

  it('一括でまとめて渡しても、同時には走らせず 1 件ずつ処理する', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b'), target('mat-c')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(result.current.downloadStates).toEqual({
      'mat-a': 'downloading',
      'mat-b': 'queued',
      'mat-c': 'queued',
    })

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    // 3 件目はまだ取得に進んでいない
    expect(requestedIds()).toEqual(['mat-a', 'mat-b'])
  })

  it('1 件失敗しても行列は止めず、失敗した資料だけ error として残す', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(new Response('', { status: 500 }))
    })

    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('error'))
    await waitFor(() => expect(deferreds).toHaveLength(2))

    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('done'))
    expect(result.current.downloadStates['mat-a']).toBe('error')
    // 失敗した分は保存が起動していない
    expect(clickedHrefs).toHaveLength(1)
  })

  it('すでに待ち行列にある資料は二重に積まない', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
      // 一括ボタンを続けて押した状況
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })

    // 2 件だけで打ち止め（重複して積まれていれば 3 件目の取得が始まる）
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('done'))
    expect(deferreds).toHaveLength(2)
    expect(clickedHrefs).toHaveLength(2)
  })

  it('中止すると、処理中の 1 件は最後まで進み、残りは待ち行列から消える', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b'), target('mat-c')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))

    act(() => {
      result.current.stopDownload()
    })

    // 押した瞬間に順番待ちの表示が消える（処理中の 1 件だけが残る）
    expect(result.current.downloadStates['mat-b']).toBeUndefined()
    expect(result.current.downloadStates['mat-c']).toBeUndefined()

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })

    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('done'))
    // 残りは取得に進まない
    expect(deferreds).toHaveLength(1)
  })

  it('中止の直後に別の資料を押しても、中止した資料は復活しない', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b'), target('mat-c')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))

    // mat-a の処理中に中止し、終わる前に別の資料 mat-d を押す
    act(() => {
      result.current.stopDownload()
      result.current.downloadMaterials([target('mat-d')])
    })

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-d']).toBe('downloading'))
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-d'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-d']).toBe('done'))

    // 中止した mat-b / mat-c は取得に進んでいない（mat-a → mat-d の 2 件だけ）
    expect(requestedIds()).toEqual(['mat-a', 'mat-d'])
    expect(result.current.downloadStates['mat-b']).toBeUndefined()
    expect(result.current.downloadStates['mat-c']).toBeUndefined()
  })

  it('画面を離れると、処理中の 1 件は最後まで進み、順番待ちは捨てられる', async () => {
    const { result, unmount } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))

    // mat-a の取得中に画面を離れる（SPA 内の遷移でアンマウント）
    unmount()

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(clickedHrefs).toHaveLength(1))

    // 処理中だった mat-a の保存は起動し、順番待ちの mat-b は取得に進まない
    expect(clickedHrefs[0]).toContain('mat-a.pdf')
    expect(deferreds).toHaveLength(1)
  })

  it('失敗の原因に HTTP status を残し、計測イベントは送らない', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      // 403 = 配布不可。恒久的な失敗と一時的な失敗を後から切り分けられる必要がある
      deferreds[0]!.resolve(
        new Response(JSON.stringify({ detail: 'material is not downloadable' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    })
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('error'))

    const logged = consoleError.mock.calls.find((c) => c[0] === '教材のダウンロードに失敗しました')
    expect(logged).toBeDefined()
    expect((logged?.[1] as Error).message).toContain('status: 403')
    // 保存が起動していないので計測も送らない（送ると失敗が DL 数に混ざる）
    expect(mockTrackEvent).not.toHaveBeenCalled()
    expect(clickedHrefs).toHaveLength(0)
  })

  it('成功したときは計測イベントを送る', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail', courseSlug: 'c1' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('done'))

    expect(mockTrackEvent).toHaveBeenCalledWith('material_download', {
      screen_name: 'lecture_detail',
      material_id: 'mat-a',
      material_title: '教材 mat-a',
      course_slug: 'c1',
    })
  })

  it('新しい実行を始めると、前の実行の集計を引き継がない', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    // 1 回目: 2 件積んで 1 件失敗させる
    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(new Response('', { status: 500 }))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(result.current.downloadRun?.running).toBe(false))
    expect(result.current.downloadRun).toMatchObject({ total: 2, done: 1, failed: 1 })

    // 2 回目: 別の資料を 1 件だけ押す
    act(() => {
      result.current.downloadMaterials([target('mat-c')])
    })

    // 前の実行の失敗は「今の実行」に混ざらない。
    // カード側の error は再試行導線として残るので、そちらは別物として保持される
    expect(result.current.downloadRun).toMatchObject({
      total: 1,
      done: 0,
      failed: 0,
      stopped: 0,
      running: true,
    })
    expect(result.current.downloadStates['mat-a']).toBe('error')
  })

  it('中止すると、捨てた件数が中止として残り、実行の総数から引かれる', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b'), target('mat-c')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(result.current.downloadRun).toMatchObject({ total: 3, stopped: 0 })

    act(() => {
      result.current.stopDownload()
    })

    // 処理中の 1 件だけが残り、捨てた 2 件は中止として数える
    expect(result.current.downloadRun).toMatchObject({ total: 1, stopped: 2 })

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(result.current.downloadRun?.running).toBe(false))
    // 中止と正常終了を画面が区別できるよう、終わったあとも中止の件数が残る
    expect(result.current.downloadRun).toMatchObject({ total: 1, done: 1, stopped: 2 })
  })

  it('個別とほぼ同時に一括を押しても、同じ待ち行列に合流して 1 件ずつ処理される', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    // カードのボタン（個別）の直後に一括ボタンを押した状況。一括には個別で押した資料も含まれる
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterials([target('mat-a'), target('mat-b'), target('mat-c')])
    })

    // mat-a は二重に積まれず、残りは順番待ちに合流する
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(result.current.downloadStates).toEqual({
      'mat-a': 'downloading',
      'mat-b': 'queued',
      'mat-c': 'queued',
    })

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(3))
    await act(async () => {
      deferreds[2]!.resolve(materialDetailResponse('mat-c'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-c']).toBe('done'))

    // 取得は a → b → c の順に 1 回ずつ。保存も 3 件だけ起動している
    expect(requestedIds()).toEqual(['mat-a', 'mat-b', 'mat-c'])
    expect(clickedHrefs).toHaveLength(3)
  })
})
