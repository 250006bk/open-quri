import { Blob } from 'node:buffer'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { BlobReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import { TestApiProvider } from '@/test/api-test-utils'
import * as zipArchive from '@/lib/createZipArchive'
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
let clickedFileNames: string[] = []

function materialDetailResponse(id: string) {
  return new Response(
    JSON.stringify({
      id,
      title: `教材 ${id}`,
      document_type: 'file',
      file_type: 'pdf',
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

// この wrapper は StrictMode を有効にしていないため、その setup → cleanup → setup は検証しない。
function wrapper({ children }: { children: ReactNode }) {
  return createElement(TestApiProvider, null, children)
}

function target(id: string) {
  return { id, title: `教材 ${id}` }
}

function downloadContext(
  context: Partial<Parameters<typeof useMaterialDownloadQueue>[0]> = {}
): Parameters<typeof useMaterialDownloadQueue>[0] {
  return {
    screenName: 'lecture_detail',
    courseTitle: 'Course',
    lectureTitle: 'Lecture',
    ...context,
  }
}

function renderDownloadQueue(
  context: Partial<Parameters<typeof useMaterialDownloadQueue>[0]> = {}
) {
  return renderHook(() => useMaterialDownloadQueue(downloadContext(context)), { wrapper })
}

async function respondToRequest(index: number, response: Response) {
  await waitFor(() => expect(deferreds).toHaveLength(index + 1))
  await act(async () => deferreds[index]!.resolve(response))
}

/** 直近に取得しようとした教材 ID（fetch の URL から拾う） */
function requestedIds() {
  return deferreds.map((d) => d.url.split('/v1/materials/')[1]?.split('?')[0] ?? '')
}

beforeEach(() => {
  // NodeのResponse.blob()と同じ実装を使い、jsdomのBlobとの混在でバイトが文字列化されるのを防ぐ。
  vi.stubGlobal('Blob', Blob)
  deferreds = []
  clickedHrefs = []
  clickedDownloadFlags = []
  clickedFileNames = []
  vi.clearAllMocks()
  mockTrackEvent.mockReset()
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:material-archive'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  })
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
    clickedFileNames.push(this.download)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useMaterialDownloadQueue', () => {
  it('一括ZIPも一覧のドキュメントIDを取得し、表示中の版の本文を格納する', async () => {
    const { result } = renderDownloadQueue()
    const original = new Uint8Array([1, 2, 3, 4])
    act(() =>
      result.current.downloadMaterialsAsArchive([
        { id: 'mat-a', title: 'English slides', documentId: 'doc-en', fileType: 'pdf' },
      ])
    )
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).toContain('/v1/documents/doc-en')
    await respondToRequest(
      0,
      new Response(
        JSON.stringify({
          id: 'doc-en',
          material_id: 'mat-a',
          title: '取得したドキュメント',
          file_type: 'txt',
          content_url: 'https://files.example/slides-en.pdf',
        }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    )
    await respondToRequest(1, new Response(original))
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]![0] as Blob
    const reader = new ZipReader(new BlobReader(blob))
    const entries = await reader.getEntries()
    expect(entries.map((entry) => entry.filename)).toEqual(['取得したドキュメント.txt'])
    expect(await entries[0]!.getData!(new Uint8ArrayWriter())).toEqual(original)
    expect(deferreds.map((entry) => entry.url).some((url) => url.includes('/v1/materials/'))).toBe(
      false
    )
    await reader.close()
  })

  it.each([
    { title: '取得した教材', expectedName: '取得した教材.ipynb' },
    { title: '', expectedName: 'material.ipynb' },
  ])('取得した種別がなければ一覧の種別を使う（$expectedName）', async ({ title, expectedName }) => {
    const createArchive = vi
      .spyOn(zipArchive, 'createZipArchive')
      .mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() =>
      result.current.downloadMaterialsAsArchive([
        { id: 'mat-a', title: '一覧の教材', fileType: 'ipynb' },
      ])
    )
    const detail = await materialDetailResponse('mat-a').json()
    await respondToRequest(
      0,
      new Response(JSON.stringify({ ...detail, title, file_type: null }), {
        headers: { 'Content-Type': 'application/json' },
      })
    )
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await waitFor(() => expect(createArchive).toHaveBeenCalled())
    expect(createArchive.mock.calls[0]?.[0]).toEqual([
      { name: expectedName, data: new Uint8Array([1]) },
    ])
  })

  it('一括の指定ドキュメントが404なら別の版へ切り替えず失敗を通知する', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderDownloadQueue()
    act(() =>
      result.current.downloadMaterialsAsArchive([
        { id: 'mat-a', title: 'English slides', documentId: 'doc-missing' },
      ])
    )
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).toContain('/v1/documents/doc-missing')
    await respondToRequest(0, new Response('', { status: 404 }))
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'fetch',
      failedIds: ['mat-a'],
    })
    expect(deferreds).toHaveLength(1)
    expect(clickedHrefs).toEqual([])
  })

  it('一括のドキュメント詳細取得中に離脱すると中断し、遅い応答から保存しない', async () => {
    const { result, unmount } = renderDownloadQueue()
    act(() =>
      result.current.downloadMaterialsAsArchive([
        { id: 'mat-a', title: 'English slides', documentId: 'doc-en' },
      ])
    )
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).toContain('/v1/documents/doc-en')
    const request = vi.mocked(fetch).mock.calls[0]![0] as Request
    expect(request.signal.aborted).toBe(false)
    unmount()
    expect(request.signal.aborted).toBe(true)
    await respondToRequest(
      0,
      new Response(JSON.stringify({ content_url: 'https://files.example/slides-en.pdf' }), {
        headers: { 'Content-Type': 'application/json' },
      })
    )
    expect(deferreds).toHaveLength(1)
    expect(clickedHrefs).toEqual([])
    expect(mockTrackEvent).not.toHaveBeenCalled()
  })

  it.each([
    ['コース', '第1回', 'コース_第1回.zip'],
    ['コース', '第2回', 'コース_第2回.zip'],
    ['コース/:', '講義?*', 'コース___講義__.zip'],
    ['', '', '_.zip'],
    ['CON', '講義. ', 'CON_講義.zip'],
  ])(
    'ZIP名に画面のコース名と講義名を使い、禁止文字を補正する（ケース%#）',
    async (courseTitle, lectureTitle, expected) => {
      vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
      const { result } = renderDownloadQueue({
        courseTitle,
        lectureTitle,
        courseSlug: 'course-slug',
      })
      act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
      await respondToRequest(0, materialDetailResponse('mat-a'))
      await respondToRequest(1, new Response(new Uint8Array([1])))
      await waitFor(() => expect(clickedFileNames).toEqual([expected]))
    }
  )

  it('長いコース名・講義名のZIP名も拡張子込みで255 UTF-8バイト以内に収める', async () => {
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue({
      courseTitle: '講義😀'.repeat(80),
      lectureTitle: '演習',
    })
    act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await waitFor(() => expect(clickedFileNames).toHaveLength(1))
    expect(new TextEncoder().encode(clickedFileNames[0]).byteLength).toBeLessThanOrEqual(255)
    expect(clickedFileNames[0]).toMatch(/\.zip$/)
    expect(clickedFileNames[0]).not.toContain('\uFFFD')
  })

  it('待機中にタイトルが変わっても投入時点の名前でZIPを保存する', async () => {
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result, rerender } = renderHook(
      ({ courseTitle, lectureTitle }) =>
        useMaterialDownloadQueue(downloadContext({ courseTitle, lectureTitle })),
      { wrapper, initialProps: { courseTitle: '元コース', lectureTitle: '元講義' } }
    )
    act(() => {
      result.current.downloadMaterials([target('mat-b')])
      result.current.downloadMaterialsAsArchive([target('mat-a')])
    })
    rerender({ courseTitle: '新コース', lectureTitle: '新講義' })
    await respondToRequest(0, materialDetailResponse('mat-b'))
    await respondToRequest(1, materialDetailResponse('mat-a'))
    await respondToRequest(2, new Response(new Uint8Array([1])))
    await waitFor(() => expect(clickedFileNames).toEqual(['教材 mat-b.pdf', '元コース_元講義.zip']))
  })

  it('一括は教材取得後にZIP作成中へ移り、個別状態を変えず失敗IDだけ返す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let finishZip!: (archive: Blob) => void
    vi.spyOn(zipArchive, 'createZipArchive').mockImplementationOnce(
      () => new Promise((resolve) => (finishZip = resolve))
    )
    const { result } = renderDownloadQueue()
    expect(result.current.archiveDownload).toBeNull()

    act(() =>
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-a'), target('mat-b')])
    )
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(2, new Response('', { status: 403 }))
    await waitFor(() => expect(finishZip).toBeDefined())
    expect(result.current.archiveDownload).toEqual({ phase: 'creating_zip' })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(clickedHrefs).toHaveLength(0)
    await act(async () => finishZip(new Blob([new Uint8Array([1])])))
    expect(result.current.archiveDownload).toEqual({
      phase: 'started',
      failedIds: ['mat-b'],
    })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})

    act(() => result.current.downloadMaterials([target('mat-b')]))
    expect(result.current.downloadStates['mat-b']).toBe('downloading')
    expect(result.current.downloadErrorReasons['mat-b']).toBeUndefined()
    await respondToRequest(3, materialDetailResponse('mat-b'))
    expect(result.current.downloadStates['mat-b']).toBe('started')
    expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: ['mat-b'] })
    expect(clickedHrefs).toHaveLength(2)
  })

  it('全教材の取得に失敗した一括は保存せず、取得失敗と全対象IDを返す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const createArchive = vi.spyOn(zipArchive, 'createZipArchive')
    const { result } = renderDownloadQueue()
    act(() => result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')]))
    await respondToRequest(0, new Response('', { status: 403 }))
    await respondToRequest(1, new Response('', { status: 404 }))
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'fetch',
      failedIds: ['mat-a', 'mat-b'],
    })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(clickedHrefs).toHaveLength(0)
    expect(createArchive).not.toHaveBeenCalled()
  })

  it('個別保存の後に待つ一括は全対象を含め、入力内の重複を除き、後続の一括で進行表示を置き換えない', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterialsAsArchive([
        target('mat-a'),
        target('mat-b'),
        target('mat-b'),
        target('mat-c'),
      ])
      result.current.downloadMaterialsAsArchive([target('mat-d')])
    })
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    expect(result.current.downloadStates).toEqual({ 'mat-a': 'downloading' })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(1, materialDetailResponse('mat-a'))
    await respondToRequest(2, new Response(new Uint8Array([1])))
    await respondToRequest(3, materialDetailResponse('mat-b'))
    await respondToRequest(4, new Response(new Uint8Array([2])))
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(5, materialDetailResponse('mat-c'))
    await respondToRequest(6, new Response(new Uint8Array([3])))
    await waitFor(() => expect(deferreds).toHaveLength(8))
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(7, new Response('', { status: 403 }))
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'fetch',
      failedIds: ['mat-d'],
    })
    expect(requestedIds().filter(Boolean)).toEqual(['mat-a', 'mat-a', 'mat-b', 'mat-c', 'mat-d'])
    expect(clickedHrefs).toHaveLength(2)
  })

  it('一括の間に個別保存があるとき、次の一括の待機中も処理中を示す', async () => {
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() => {
      result.current.downloadMaterialsAsArchive([target('mat-a')])
      result.current.downloadMaterials([target('mat-b')])
      result.current.downloadMaterialsAsArchive([target('mat-c')])
    })
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await waitFor(() => expect(deferreds).toHaveLength(3))
    expect(result.current.downloadStates['mat-b']).toBe('downloading')
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(2, materialDetailResponse('mat-b'))
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await respondToRequest(3, materialDetailResponse('mat-c'))
    await respondToRequest(4, new Response(new Uint8Array([3])))
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: [] })
    expect(clickedHrefs).toHaveLength(3)
  })

  it.each(['fetching', 'creating_zip'] as const)(
    '講義移動で%s中の一括を消し、遅い完了は次の講義の進行を上書きしない',
    async (phase) => {
      let finishZip!: (archive: Blob) => void
      vi.spyOn(zipArchive, 'createZipArchive').mockImplementationOnce(
        () => new Promise((resolve) => (finishZip = resolve))
      )
      const { result, rerender } = renderHook(
        ({ lectureSlug }) => useMaterialDownloadQueue(downloadContext({ lectureSlug })),
        { wrapper, initialProps: { lectureSlug: 'lecture-01' } }
      )
      act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
      if (phase === 'creating_zip') {
        await respondToRequest(0, materialDetailResponse('mat-a'))
        await respondToRequest(1, new Response(new Uint8Array([1])))
        await waitFor(() => expect(finishZip).toBeDefined())
      } else {
        await waitFor(() => expect(deferreds).toHaveLength(1))
      }
      expect(result.current.archiveDownload).toEqual({
        phase: phase === 'creating_zip' ? 'creating_zip' : 'downloading',
      })
      rerender({ lectureSlug: 'lecture-02' })
      expect(result.current.archiveDownload).toBeNull()
      act(() => result.current.downloadMaterialsAsArchive([target('mat-b')]))
      expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
      if (phase === 'creating_zip') {
        await act(async () => finishZip(new Blob([new Uint8Array([1])])))
      } else {
        await act(async () => deferreds[0]!.resolve(materialDetailResponse('mat-a')))
      }
      const nextIndex = phase === 'creating_zip' ? 2 : 1
      await waitFor(() => expect(deferreds).toHaveLength(nextIndex + 1))
      expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
      expect(result.current.downloadStates['mat-a']).toBeUndefined()
      expect(clickedHrefs).toHaveLength(0)
      expect(mockTrackEvent).not.toHaveBeenCalled()
    }
  )

  it('講義移動で個別保存の後に待つ一括を捨て、個別の遅い完了で復活させない', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result, rerender } = renderHook(
      ({ lectureSlug }) => useMaterialDownloadQueue(downloadContext({ lectureSlug })),
      { wrapper, initialProps: { lectureSlug: 'lecture-01' } }
    )
    act(() => result.current.downloadMaterials([target('mat-b')]))
    await respondToRequest(0, new Response('', { status: 403 }))
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterialsAsArchive([target('mat-b')])
    })
    expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    await waitFor(() => expect(deferreds).toHaveLength(2))
    expect(result.current.downloadStates['mat-b']).toBe('error')
    rerender({ lectureSlug: 'lecture-02' })
    expect(result.current.archiveDownload).toBeNull()
    await act(async () => deferreds[1]!.resolve(materialDetailResponse('mat-a')))
    expect(result.current.archiveDownload).toBeNull()
    expect(result.current.downloadStates['mat-b']).toBe('error')
    expect(result.current.downloadErrorReasons['mat-b']).toBe('unavailable')
    expect(deferreds).toHaveLength(2)
  })

  it.each(['started', 'fetch', 'too_large', 'archive'] as const)(
    '一括の結果が%sでも既存の個別保存・失敗の状態を保持する',
    async (outcome) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const createArchive = vi.spyOn(zipArchive, 'createZipArchive')
      if (outcome === 'archive') createArchive.mockRejectedValueOnce(new Error('zip failed'))
      else createArchive.mockResolvedValue(new Blob([new Uint8Array([1])]))
      const { result } = renderDownloadQueue()
      act(() => result.current.downloadMaterials([target('mat-a'), target('mat-b')]))
      await respondToRequest(0, new Response('', { status: 403 }))
      await respondToRequest(1, materialDetailResponse('mat-b'))
      const states = { 'mat-a': 'error', 'mat-b': 'started' }
      const reasons = { 'mat-a': 'unavailable' }
      expect(result.current.downloadStates).toEqual(states)

      act(() => result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')]))
      expect(result.current.downloadStates).toEqual(states)
      expect(result.current.downloadErrorReasons).toEqual(reasons)
      if (outcome === 'fetch') {
        await respondToRequest(2, new Response('', { status: 403 }))
        await respondToRequest(3, new Response('', { status: 404 }))
      } else {
        await respondToRequest(2, materialDetailResponse('mat-a'))
        await respondToRequest(
          3,
          new Response(new Uint8Array([1]), {
            headers: outcome === 'too_large' ? { 'Content-Length': '100000001' } : {},
          })
        )
        if (outcome !== 'too_large') {
          await respondToRequest(4, materialDetailResponse('mat-b'))
          await respondToRequest(5, new Response(new Uint8Array([2])))
        }
      }
      await waitFor(() =>
        expect(result.current.archiveDownload?.phase).toBe(
          outcome === 'started' ? 'started' : 'error'
        )
      )
      expect(result.current.archiveDownload).toEqual(
        outcome === 'started'
          ? { phase: 'started', failedIds: [] }
          : { phase: 'error', reason: outcome, failedIds: ['mat-a', 'mat-b'] }
      )
      expect(result.current.downloadStates).toEqual(states)
      expect(result.current.downloadErrorReasons).toEqual(reasons)
    }
  )

  it('一括の中断と遅い取得完了で、同じ教材の個別失敗を消さない', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result, rerender } = renderHook(
      ({ lectureSlug }) => useMaterialDownloadQueue(downloadContext({ lectureSlug })),
      { wrapper, initialProps: { lectureSlug: 'lecture-01' } }
    )
    act(() => result.current.downloadMaterials([target('mat-a')]))
    await respondToRequest(0, new Response('', { status: 403 }))
    act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
    await waitFor(() => expect(deferreds).toHaveLength(2))
    rerender({ lectureSlug: 'lecture-02' })
    expect(result.current.archiveDownload).toBeNull()
    await act(async () => deferreds[1]!.resolve(materialDetailResponse('mat-a')))
    expect(result.current.downloadStates).toEqual({ 'mat-a': 'error' })
    expect(result.current.downloadErrorReasons).toEqual({ 'mat-a': 'unavailable' })
  })

  it('一括の投入は個別保存の表示リセット時刻を延ばさない', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { result } = renderDownloadQueue()
      act(() => result.current.downloadMaterials([target('mat-a')]))
      await respondToRequest(0, materialDetailResponse('mat-a'))
      expect(result.current.downloadStates['mat-a']).toBe('started')
      act(() => vi.advanceTimersByTime(4000))
      act(() => result.current.downloadMaterialsAsArchive([target('mat-b')]))
      await waitFor(() => expect(deferreds).toHaveLength(2))
      act(() => vi.advanceTimersByTime(1000))
      expect(result.current.downloadStates['mat-a']).toBeUndefined()
      expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('個別取得中に一括を投入しても、ZIPを待たず5秒後に個別の起動済み表示を消す', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { result } = renderDownloadQueue()
      act(() => {
        result.current.downloadMaterials([target('mat-a')])
        result.current.downloadMaterialsAsArchive([target('mat-b')])
      })
      await respondToRequest(0, materialDetailResponse('mat-a'))
      await waitFor(() => expect(deferreds).toHaveLength(2))
      expect(result.current.downloadStates['mat-a']).toBe('started')
      act(() => vi.advanceTimersByTime(5000))
      expect(result.current.downloadStates['mat-a']).toBeUndefined()
      expect(result.current.archiveDownload).toEqual({ phase: 'downloading' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('ZIP待機中に追加した個別の処理中・順番待ちは、前の起動済み表示のリセットで消さない', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    try {
      const { result } = renderDownloadQueue()
      act(() => {
        result.current.downloadMaterials([target('mat-a')])
        result.current.downloadMaterialsAsArchive([target('mat-b')])
      })
      await respondToRequest(0, materialDetailResponse('mat-a'))
      await waitFor(() => expect(deferreds).toHaveLength(2))
      act(() => result.current.downloadMaterials([target('mat-c'), target('mat-d')]))
      await respondToRequest(1, materialDetailResponse('mat-b'))
      await respondToRequest(2, new Response(new Uint8Array([1])))
      await waitFor(() => expect(deferreds).toHaveLength(4))
      act(() => vi.advanceTimersByTime(5000))
      expect(result.current.downloadStates).toEqual({
        'mat-c': 'downloading',
        'mat-d': 'queued',
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('後続の個別保存の起動済み表示は、先行の5秒タイマーで早く消さない', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    try {
      const { result } = renderDownloadQueue()
      act(() => {
        result.current.downloadMaterials([target('mat-a')])
        result.current.downloadMaterialsAsArchive([target('mat-b')])
      })
      await respondToRequest(0, materialDetailResponse('mat-a'))
      await waitFor(() => expect(deferreds).toHaveLength(2))
      act(() => vi.advanceTimersByTime(4000))
      act(() => result.current.downloadMaterials([target('mat-c'), target('mat-d')]))
      await respondToRequest(1, materialDetailResponse('mat-b'))
      await respondToRequest(2, new Response(new Uint8Array([1])))
      await respondToRequest(3, materialDetailResponse('mat-c'))
      await waitFor(() => expect(deferreds).toHaveLength(5))
      act(() => vi.advanceTimersByTime(1000))
      expect(result.current.downloadStates).toEqual({
        'mat-c': 'started',
        'mat-d': 'downloading',
      })
      act(() => vi.advanceTimersByTime(4000))
      expect(result.current.downloadStates).toEqual({ 'mat-d': 'downloading' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('続けて押しても同時には走らせず、押した順に 1 件ずつ処理する', async () => {
    const { result } = renderDownloadQueue()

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

  it('一覧に表示しているドキュメントを指定して取得し、その版のタイトル由来の名前で保存する', async () => {
    const { result } = renderDownloadQueue()

    act(() => {
      result.current.downloadMaterials([
        { id: 'mat-a', title: 'Lecture slides', documentId: 'doc-en', fileType: 'pdf' },
      ])
    })

    // 設定言語が変わった直後でも、通常閲覧の解決（getMaterial）に任せず表示中の版を取る
    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(deferreds[0]!.url).toContain('/v1/documents/doc-en')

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
    expect(clickedFileNames).toEqual(['Lecture slides.pdf'])
  })

  it('保存を起動するアンカーに download 属性を付ける（同一オリジンの URL で遷移せず保存にするため）', async () => {
    const { result } = renderDownloadQueue()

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
    const { result } = renderDownloadQueue()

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

  it('一括ダウンロードは全教材を取得して1つのZIPだけを保存する', async () => {
    const { result } = renderDownloadQueue({ lectureSlug: 'lecture-01' })

    act(() => {
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })

    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1, 2, 3])))
    await respondToRequest(2, materialDetailResponse('mat-b'))
    await respondToRequest(3, new Response(new Uint8Array([4, 5, 6])))

    await waitFor(() => expect(clickedHrefs).toEqual(['blob:material-archive']), {
      timeout: 10_000,
    })
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: [] })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(mockTrackEvent).toHaveBeenCalledTimes(2)
  })

  it('ZIP作成が返したBlobをそのまま保存へ渡し、対象バイトを変えない', async () => {
    const archive = new Blob([new Uint8Array([99, 1, 2, 3, 88]).subarray(1, 4)], {
      type: 'application/zip',
    })
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(archive)
    const { result } = renderDownloadQueue()

    act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledOnce())

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]?.[0]
    expect(blob).toBeInstanceOf(Blob)
    if (!(blob instanceof Blob)) throw new Error('ZIPのBlobが渡されていません')
    expect(blob).toBe(archive)
    const bytes = await blob.arrayBuffer()

    expect(blob.type).toBe('application/zip')
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('一括取得中に画面を離れると通信を中断し、ZIPを保存しない', async () => {
    const { result, unmount } = renderDownloadQueue({ lectureSlug: 'lecture-01' })

    act(() => result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await waitFor(() => expect(deferreds).toHaveLength(2))

    unmount()
    expect(vi.mocked(fetch).mock.calls[1]?.[1]?.signal?.aborted).toBe(true)
    await act(async () => deferreds[1]!.resolve(new Response(new Uint8Array([1, 2, 3]))))

    expect(deferreds).toHaveLength(2)
    expect(clickedHrefs).toHaveLength(0)
    expect(mockTrackEvent).not.toHaveBeenCalled()
  })

  it('ZIP生成中にlectureSlugを更新すると保存を起動せず、旧教材の状態を消す', async () => {
    let finishZip!: (archive: Blob) => void
    vi.spyOn(zipArchive, 'createZipArchive').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishZip = resolve
        })
    )
    const { result, rerender } = renderHook(
      (props: { lectureSlug: string }) =>
        useMaterialDownloadQueue(downloadContext({ lectureSlug: props.lectureSlug })),
      { wrapper, initialProps: { lectureSlug: 'lecture-01' } }
    )

    act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await waitFor(() => expect(finishZip).toBeTypeOf('function'))

    rerender({ lectureSlug: 'lecture-02' })
    expect(vi.mocked(zipArchive.createZipArchive).mock.calls[0]?.[1]?.aborted).toBe(true)
    await act(async () => finishZip(new Blob([new Uint8Array([1])])))

    expect(clickedHrefs).toHaveLength(0)
    expect(mockTrackEvent).not.toHaveBeenCalled()
    expect(result.current.downloadStates['mat-a']).toBeUndefined()
  })

  it('一括の一部取得に失敗しても成功分のZIPを保存し、失敗した教材IDを返す', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderDownloadQueue({ lectureSlug: 'lecture-01' })

    act(() => {
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1, 2, 3])))
    await respondToRequest(2, new Response('', { status: 403 }))

    await waitFor(() => expect(clickedHrefs).toEqual(['blob:material-archive']), {
      timeout: 10_000,
    })
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: ['mat-b'] })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    consoleError.mockRestore()
  })

  it.each([403, 503])('一括の本文取得が%sなら5xxだけ1回再試行する', async (status) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(zipArchive, 'createZipArchive').mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()

    act(() => result.current.downloadMaterialsAsArchive([target('mat-a')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response('', { status }))

    if (status === 503) {
      await waitFor(() => expect(deferreds).toHaveLength(3))
      expect(deferreds[2]!.url).toBe(deferreds[1]!.url)
      await act(async () => deferreds[2]!.resolve(new Response(new Uint8Array([1, 2]))))
      await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
      expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: [] })
      expect(clickedHrefs).toEqual(['blob:material-archive'])
    } else {
      await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('error'))
      expect(result.current.archiveDownload).toEqual({
        phase: 'error',
        reason: 'fetch',
        failedIds: ['mat-a'],
      })
      expect(deferreds).toHaveLength(2)
      expect(clickedHrefs).toHaveLength(0)
    }
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
  })

  it('本文のContent-Lengthが100MBを超える場合はZIPを保存せず、一括対象をtoo_largeにする', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderDownloadQueue()

    act(() => result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')]))
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(
      1,
      new Response(new Uint8Array([1]), { headers: { 'Content-Length': '100000001' } })
    )

    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('error'))
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'too_large',
      failedIds: ['mat-a', 'mat-b'],
    })
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(deferreds).toHaveLength(2)
    expect(clickedHrefs).toHaveLength(0)
    expect(mockTrackEvent).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('ZIP生成に失敗したときは保存せず、一括対象をerrorにする', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(zipArchive, 'createZipArchive').mockRejectedValueOnce(new Error('zip failed'))
    const { result } = renderDownloadQueue()

    act(() => {
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await respondToRequest(2, materialDetailResponse('mat-b'))
    await respondToRequest(3, new Response(new Uint8Array([2])))

    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('error'))
    expect(result.current.downloadStates).toEqual({})
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'archive',
      failedIds: ['mat-a', 'mat-b'],
    })
    expect(clickedHrefs).toHaveLength(0)
    expect(mockTrackEvent).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('取得失敗後にZIP作成が失敗した場合も、保存しなかった全対象IDを返す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(zipArchive, 'createZipArchive').mockRejectedValueOnce(new Error('zip failed'))
    const { result } = renderDownloadQueue()
    act(() =>
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b'), target('mat-c')])
    )
    await respondToRequest(0, new Response('', { status: 503 }))
    await respondToRequest(1, new Response('', { status: 503 }))
    await respondToRequest(2, new Response('', { status: 403 }))
    await respondToRequest(3, materialDetailResponse('mat-c'))
    await respondToRequest(4, new Response(new Uint8Array([3])))

    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('error'))
    expect(result.current.archiveDownload).toEqual({
      phase: 'error',
      reason: 'archive',
      failedIds: ['mat-a', 'mat-b', 'mat-c'],
    })
    expect(result.current.downloadErrorReasons).toEqual({})
    expect(result.current.downloadStates).toEqual({})
    expect(clickedHrefs).toHaveLength(0)
    expect(mockTrackEvent).not.toHaveBeenCalled()
  })

  it('一時的な失敗（5xx）は 1 回だけ黙って再試行し、成功すれば失敗として見せない', async () => {
    const { result } = renderDownloadQueue()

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
    const { result } = renderDownloadQueue()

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
    const { result } = renderDownloadQueue()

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
    const { result, unmount } = renderDownloadQueue()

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

  // アンマウントなしで講義の slug が変わった場合も扱うため、hook の再描画で検証する。
  describe('別の講義へ移ったとき', () => {
    function renderForLecture(lectureSlug: string) {
      return renderHook(
        (props: { lectureSlug: string }) =>
          useMaterialDownloadQueue(
            downloadContext({ courseSlug: 'c1', lectureSlug: props.lectureSlug })
          ),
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
    const { result } = renderDownloadQueue()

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
    const { result } = renderDownloadQueue({ courseSlug: 'c1' })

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
      const { result } = renderDownloadQueue()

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
    const { result } = renderDownloadQueue()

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

  it('個別の待機中の教材もZIPに含め、ZIP完了まで追加の個別保存を重複投入しない', async () => {
    const createArchive = vi
      .spyOn(zipArchive, 'createZipArchive')
      .mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() => {
      result.current.downloadMaterials([target('mat-a'), target('mat-b')])
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, materialDetailResponse('mat-b'))
    act(() => result.current.downloadMaterials([target('mat-a'), target('mat-b')]))
    await respondToRequest(2, materialDetailResponse('mat-a'))
    await respondToRequest(3, new Response(new Uint8Array([1])))
    await respondToRequest(4, materialDetailResponse('mat-b'))
    await respondToRequest(5, new Response(new Uint8Array([2])))
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    expect(createArchive.mock.calls[0]?.[0].map((entry) => entry.name)).toEqual([
      '教材 mat-a.pdf',
      '教材 mat-b.pdf',
    ])
    expect(deferreds).toHaveLength(6)
    expect(clickedHrefs).toHaveLength(3)
  })

  it('対象が重なる一括を続けて投入しても、それぞれのZIPに全対象を含める', async () => {
    const createArchive = vi
      .spyOn(zipArchive, 'createZipArchive')
      .mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() => {
      result.current.downloadMaterialsAsArchive([target('mat-a')])
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response(new Uint8Array([1])))
    await respondToRequest(2, materialDetailResponse('mat-a'))
    await respondToRequest(3, new Response(new Uint8Array([1])))
    act(() => result.current.downloadMaterials([target('mat-a')]))
    await respondToRequest(4, materialDetailResponse('mat-b'))
    await respondToRequest(5, new Response(new Uint8Array([2])))
    await waitFor(() => expect(createArchive).toHaveBeenCalledTimes(2))
    expect(createArchive.mock.calls.map(([entries]) => entries.map((entry) => entry.name))).toEqual(
      [['教材 mat-a.pdf'], ['教材 mat-a.pdf', '教材 mat-b.pdf']]
    )
    expect(deferreds).toHaveLength(6)
    expect(clickedHrefs).toHaveLength(2)
  })

  it('個別保存済みでもZIP用の取得に失敗した教材は一括の失敗IDに含める', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const createArchive = vi
      .spyOn(zipArchive, 'createZipArchive')
      .mockResolvedValue(new Blob([new Uint8Array([1])]))
    const { result } = renderDownloadQueue()
    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b')])
    })
    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, new Response('', { status: 403 }))
    await respondToRequest(2, materialDetailResponse('mat-b'))
    await respondToRequest(3, new Response(new Uint8Array([2])))
    await waitFor(() =>
      expect(result.current.archiveDownload).toEqual({ phase: 'started', failedIds: ['mat-a'] })
    )
    expect(createArchive.mock.calls[0]?.[0]).toEqual([
      { name: '教材 mat-b.pdf', data: new Uint8Array([2]) },
    ])
    expect(result.current.downloadStates['mat-a']).toBe('started')
  })

  it('個別とほぼ同時に一括を押しても、個別1件の後に全対象を含むZIP1件を保存する', async () => {
    const createArchive = vi.spyOn(zipArchive, 'createZipArchive')
    const { result } = renderDownloadQueue()

    act(() => {
      result.current.downloadMaterials([target('mat-a')])
      result.current.downloadMaterialsAsArchive([target('mat-a'), target('mat-b'), target('mat-c')])
    })

    await waitFor(() => expect(deferreds).toHaveLength(1))
    expect(result.current.downloadStates).toEqual({
      'mat-a': 'downloading',
    })

    await respondToRequest(0, materialDetailResponse('mat-a'))
    await respondToRequest(1, materialDetailResponse('mat-a'))
    await respondToRequest(2, new Response(new Uint8Array([1])))
    await respondToRequest(3, materialDetailResponse('mat-b'))
    await respondToRequest(4, new Response(new Uint8Array([2])))
    await respondToRequest(5, materialDetailResponse('mat-c'))
    await respondToRequest(6, new Response(new Uint8Array([3])))
    await waitFor(() => expect(result.current.archiveDownload?.phase).toBe('started'))
    expect(result.current.downloadStates).toEqual({ 'mat-a': 'started' })

    expect(requestedIds().filter(Boolean)).toEqual(['mat-a', 'mat-a', 'mat-b', 'mat-c'])
    expect(clickedHrefs).toHaveLength(2)
    expect(clickedHrefs[0]).toContain('mat-a.pdf')
    expect(clickedHrefs[1]).toBe('blob:material-archive')
    expect(createArchive.mock.calls[0]?.[0]).toEqual([
      { name: '教材 mat-a.pdf', data: new Uint8Array([1]) },
      { name: '教材 mat-b.pdf', data: new Uint8Array([2]) },
      { name: '教材 mat-c.pdf', data: new Uint8Array([3]) },
    ])
    const archive = await createArchive.mock.results[0]!.value
    const reader = new ZipReader(new BlobReader(archive))
    try {
      const entries = await reader.getEntries()
      expect(entries.map((entry) => entry.filename)).toEqual([
        '教材 mat-a.pdf',
        '教材 mat-b.pdf',
        '教材 mat-c.pdf',
      ])
      expect(
        await Promise.all(
          entries.map(async (entry) => Array.from(await entry.getData!(new Uint8ArrayWriter())))
        )
      ).toEqual([[1], [2], [3]])
    } finally {
      await reader.close()
    }
  })
})
