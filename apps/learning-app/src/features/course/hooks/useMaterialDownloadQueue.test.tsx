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
let clickedDownloadNames: string[] = []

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

// NOTE: StrictMode の「setup → cleanup → setup」二重実行は jsdom + renderHook では
// 再現しない（実測: effect setup が 1 回しか呼ばれない）。そのため cleanup で立てた
// 印を setup で戻し忘れる類の開発環境限定バグは、このテストでは検出できず、
// 実ブラウザ（dev サーバー = StrictMode 有効）での確認が必要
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
  clickedDownloadNames = []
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
    clickedDownloadNames.push(this.download)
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

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterials([target('mat-b')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(requestedIds()).toEqual(['mat-a'])
    expect(result.current.downloadStates).toEqual({
      'mat-a': 'downloading',
      'mat-b': 'queued',
    })

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    expect(requestedIds()).toEqual(['mat-a', 'mat-b'])
    expect(result.current.downloadStates['mat-a']).toBe('started')
    expect(result.current.downloadStates['mat-b']).toBe('downloading')

    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('started'))

    expect(clickedHrefs).toHaveLength(2)
    expect(clickedHrefs[0]).toContain('mat-a.pdf')
    expect(clickedHrefs[1]).toContain('mat-b.pdf')
  })

  it('一覧に表示している言語版を指定して取得し、その版のタイトル由来の名前で保存する', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([
        { id: 'mat-a', title: 'Lecture slides', documentId: 'doc-en', fileType: 'pdf' },
      ])
    })

    // 設定言語が変わった直後でも、通常閲覧の解決（getMaterial）に任せず表示中の版を取る
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).toContain('/v1/materials/mat-a/documents/doc-en')

    await act(async () => {
      deferreds[0]!.resolve(
        new Response(
          JSON.stringify({
            id: 'doc-en',
            material_id: 'mat-a',
            locale: 'en',
            title: 'Lecture slides',
            document_type: 'file',
            indexing_status: 'indexed',
            revised_at: '2026-04-01T10:00:00+09:00',
            downloadable: true,
            content_url: 'https://example-bucket.s3.amazonaws.com/mat-a-en.pdf?sig=x',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    })
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('started'))

    expect(clickedHrefs[0]).toContain('mat-a-en.pdf')
    expect(clickedDownloadNames).toEqual(['Lecture slides.pdf'])
  })

  it('言語版が分からない（旧サーバー）ときは従来どおり教材詳細から取得する', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).not.toContain('/documents/')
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
    expect(requestedIds()).toEqual(['mat-a', 'mat-b'])
  })

  it('一時的な失敗（5xx）は 1 回だけ黙って再試行し、成功すれば失敗として見せない', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(new Response('', { status: 500 }))
    })

    // 同じ資料の取得がもう一度だけ走る（利用者には失敗を見せない）
    await waitFor(() => expect(deferreds).toHaveLength(2))
    expect(requestedIds()).toEqual(['mat-a', 'mat-a'])
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('started'))
    expect(clickedHrefs).toHaveLength(1)
  })

  it('1 件失敗しても行列は止めず、失敗した資料だけ error として残す', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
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
    await waitFor(() => expect(deferreds).toHaveLength(2))
    await act(async () => {
      deferreds[1]!.resolve(new Response('', { status: 500 }))
    })

    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('error'))
    await waitFor(() => expect(deferreds).toHaveLength(3))

    await act(async () => {
      deferreds[2]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('started'))
    expect(result.current.downloadStates['mat-a']).toBe('error')
    expect(clickedHrefs).toHaveLength(1)
    consoleError.mockRestore()
  })

  it('すでに待ち行列にある資料は二重に積まない', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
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

    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('started'))
    expect(deferreds).toHaveLength(2)
    expect(clickedHrefs).toHaveLength(2)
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

    unmount()

    await act(async () => {
      deferreds[0]!.resolve(materialDetailResponse('mat-a'))
    })
    await waitFor(() => expect(clickedHrefs).toHaveLength(1))

    expect(clickedHrefs[0]).toContain('mat-a.pdf')
    expect(deferreds).toHaveLength(1)
  })

  // 講義の切り替えは param だけの遷移で、アンマウントを伴わずに hook が再利用される
  describe('別の講義へ移ったとき', () => {
    function renderForLecture(lectureSlug: string) {
      return renderHook(
        (props: { lectureSlug: string }) =>
          useMaterialDownloadQueue({
            screenName: 'lecture_detail',
            courseSlug: 'c1',
            lectureSlug: props.lectureSlug,
          }),
        { wrapper, initialProps: { lectureSlug } }
      )
    }

    it('処理中の 1 件は最後まで進み、順番待ちは捨てられる', async () => {
      const { result, rerender } = renderForLecture('lecture-01')

      act(() => {
        result.current.downloadMaterials([target('mat-a'), target('mat-b')])
      })
      await waitFor(() => expect(deferreds).toHaveLength(1))

      rerender({ lectureSlug: 'lecture-02' })

      await act(async () => {
        deferreds[0]!.resolve(materialDetailResponse('mat-a'))
      })
      await waitFor(() => expect(clickedHrefs).toHaveLength(1))

      expect(requestedIds()).toEqual(['mat-a'])
      // 捨てた資料に「順番待ち」が残ると、押せない見た目のまま再試行できなくなる
      expect(result.current.downloadStates['mat-b']).toBeUndefined()
    })

    it('取得の完了前に移っても、投入した時点の講義で計測する', async () => {
      const { result, rerender } = renderForLecture('lecture-01')

      act(() => {
        result.current.downloadMaterials([target('mat-a')])
      })
      await waitFor(() => expect(deferreds).toHaveLength(1))

      rerender({ lectureSlug: 'lecture-02' })

      await act(async () => {
        deferreds[0]!.resolve(materialDetailResponse('mat-a'))
      })
      await waitFor(() => expect(mockTrackEvent).toHaveBeenCalled())

      expect(mockTrackEvent).toHaveBeenCalledWith('material_download', {
        screen_name: 'lecture_detail',
        material_id: 'mat-a',
        material_title: '教材 mat-a',
        course_slug: 'c1',
        lecture_slug: 'lecture-01',
      })
    })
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
    expect(deferreds).toHaveLength(1)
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
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('started'))

    expect(mockTrackEvent).toHaveBeenCalledWith('material_download', {
      screen_name: 'lecture_detail',
      material_id: 'mat-a',
      material_title: '教材 mat-a',
      course_slug: 'c1',
    })
  })

  it('起動済みの表示はしばらくすると消え、失敗は再試行導線として残る', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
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
      await waitFor(() => expect(deferreds).toHaveLength(2))
      await act(async () => {
        deferreds[1]!.resolve(new Response('', { status: 500 }))
      })
      await waitFor(() => expect(deferreds).toHaveLength(3))
      await act(async () => {
        deferreds[2]!.resolve(materialDetailResponse('mat-b'))
      })
      await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('started'))

      // チェックが永遠に残らない。失敗はもう一度押せるよう残る
      act(() => {
        vi.advanceTimersByTime(5000)
      })
      expect(result.current.downloadStates['mat-b']).toBeUndefined()
      expect(result.current.downloadStates['mat-a']).toBe('error')
    } finally {
      vi.useRealTimers()
      consoleError.mockRestore()
    }
  })

  it('失敗の理由を種類ごとに残し（4xx=unavailable / 通信系=network）、押し直すと消える', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
    })

    // mat-a: 403（恒久的な失敗。再試行なし）
    await waitFor(() => expect(deferreds).toHaveLength(1))
    await act(async () => {
      deferreds[0]!.resolve(new Response('', { status: 403 }))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-a']).toBe('error'))
    expect(result.current.downloadErrorReasons['mat-a']).toBe('unavailable')

    // mat-b: 5xx が再試行込みで 2 回（一時的な失敗が回復しなかった）
    await waitFor(() => expect(deferreds).toHaveLength(2))
    await act(async () => {
      deferreds[1]!.resolve(new Response('', { status: 500 }))
    })
    await waitFor(() => expect(deferreds).toHaveLength(3))
    await act(async () => {
      deferreds[2]!.resolve(new Response('', { status: 500 }))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-b']).toBe('error'))
    expect(result.current.downloadErrorReasons['mat-b']).toBe('network')

    // （行列が空だと queued → downloading へ即座に進むため、error でないことを見る）
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
    })
    expect(['queued', 'downloading']).toContain(result.current.downloadStates['mat-a'])
    expect(result.current.downloadErrorReasons['mat-a']).toBeUndefined()
    consoleError.mockRestore()
  })

  it('個別とほぼ同時に一括を押しても、同じ待ち行列に合流して 1 件ずつ処理される', async () => {
    const { result } = renderHook(
      () => useMaterialDownloadQueue({ screenName: 'lecture_detail' }),
      { wrapper }
    )

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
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
    await act(async () => {
      deferreds[1]!.resolve(materialDetailResponse('mat-b'))
    })
    await waitFor(() => expect(deferreds).toHaveLength(3))
    await act(async () => {
      deferreds[2]!.resolve(materialDetailResponse('mat-c'))
    })
    await waitFor(() => expect(result.current.downloadStates['mat-c']).toBe('started'))

    expect(requestedIds()).toEqual(['mat-a', 'mat-b', 'mat-c'])
    expect(clickedHrefs).toHaveLength(3)
  })
})
