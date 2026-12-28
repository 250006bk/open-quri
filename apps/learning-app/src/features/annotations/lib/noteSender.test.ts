import { afterEach, describe, expect, it, vi } from 'vitest'
import { testClient } from '@/test/api-test-client'
import { createNoteSender } from './noteSender'

const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'
const NOTE_ID = '22222222-2222-4222-8222-222222222222'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const noteResponse = (status: number, body = '本文') =>
  json(status, {
    id: NOTE_ID,
    kind: 'note',
    body,
    page: null,
    created_at: '2026-11-27T00:00:00Z',
  })

function mockFetch(response: Response | Error) {
  const spy = vi.spyOn(globalThis, 'fetch')
  if (response instanceof Error) spy.mockRejectedValue(response)
  else spy.mockResolvedValue(response)
  return spy
}

const sender = () => createNoteSender(testClient, MATERIAL_ID)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('noteSender の作成', () => {
  it('ID・本文・ページを教材の付箋として送り、サーバーにある本文と作成日時を返す', async () => {
    const fetchSpy = mockFetch(noteResponse(201, '本文'))

    const result = await sender().create({
      id: NOTE_ID,
      body: '本文',
      page: { documentId: 'doc-ja', pageNumber: 3 },
    })

    const request = fetchSpy.mock.calls[0][0] as Request
    expect(request.method).toBe('POST')
    expect(new URL(request.url).pathname).toBe(`/v1/materials/${MATERIAL_ID}/notes`)
    expect(await request.json()).toEqual({
      id: NOTE_ID,
      body: '本文',
      page: { document_id: 'doc-ja', page_number: 3 },
    })
    expect(result).toEqual({ ok: true, body: '本文', createdAt: '2026-11-27T00:00:00Z' })
  })

  it('ページのない付箋（Notebook）は page を送らない', async () => {
    const fetchSpy = mockFetch(noteResponse(201))
    await sender().create({ id: NOTE_ID, body: '本文', page: null })

    const request = fetchSpy.mock.calls[0][0] as Request
    expect(await request.json()).toEqual({ id: NOTE_ID, body: '本文' })
  })

  it('同じ ID の付箋が既にあった（200）ときも成功とし、サーバーの本文を返す', async () => {
    mockFetch(noteResponse(200, '前の本文'))

    await expect(sender().create({ id: NOTE_ID, body: '新', page: null })).resolves.toEqual({
      ok: true,
      body: '前の本文',
      createdAt: '2026-11-27T00:00:00Z',
    })
  })

  it.each([
    [403, undefined, 'cannot_create'],
    [404, undefined, 'cannot_create'],
    [409, 'annotation_limit_reached', 'limit_reached'],
    [422, undefined, 'invalid'],
    [401, undefined, 'unreachable'],
    [503, undefined, 'unreachable'],
  ] as const)('%s（%s）は %s にする', async (status, errorCode, failure) => {
    mockFetch(json(status, { detail: 'error', error_code: errorCode ?? null }))

    await expect(sender().create({ id: NOTE_ID, body: '本文', page: null })).resolves.toEqual({
      ok: false,
      failure,
      ...(status >= 500 && { outcomeUnknown: true }),
    })
  })

  it('ID の衝突（409 annotation_id_conflict）はクライアントの不具合なので invalid にし、console.error に残す', async () => {
    mockFetch(json(409, { detail: 'error', error_code: 'annotation_id_conflict' }))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(sender().create({ id: NOTE_ID, body: '本文', page: null })).resolves.toEqual({
      ok: false,
      failure: 'invalid',
    })

    expect(consoleError).toHaveBeenCalled()
  })

  it('通信エラーで応答を受け取れないときは、作成できたか不明であることを返す', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    await expect(sender().create({ id: NOTE_ID, body: '本文', page: null })).resolves.toEqual({
      ok: false,
      failure: 'unreachable',
      outcomeUnknown: true,
    })
  })
})

describe('noteSender の更新', () => {
  it('本文だけを PATCH で送る', async () => {
    const fetchSpy = mockFetch(new Response(null, { status: 204 }))

    await expect(sender().update(NOTE_ID, '新しい本文')).resolves.toEqual({ ok: true })

    const request = fetchSpy.mock.calls[0][0] as Request
    expect(request.method).toBe('PATCH')
    expect(new URL(request.url).pathname).toBe(`/v1/notes/${NOTE_ID}`)
    expect(await request.json()).toEqual({ body: '新しい本文' })
  })

  it.each([
    [404, 'deleted'],
    [403, 'forbidden'],
    [422, 'invalid'],
    [500, 'unreachable'],
  ] as const)('%s は %s にする', async (status, failure) => {
    mockFetch(json(status, { detail: 'error' }))

    await expect(sender().update(NOTE_ID, '本文')).resolves.toEqual({
      ok: false,
      failure,
      ...(status >= 500 && { outcomeUnknown: true }),
    })
  })
})

describe('noteSender の削除', () => {
  it('DELETE を送り、404（削除済み）も成功として扱う', async () => {
    const fetchSpy = mockFetch(json(404, { detail: 'not found' }))

    await expect(sender().delete(NOTE_ID)).resolves.toEqual({ ok: true })

    const request = fetchSpy.mock.calls[0][0] as Request
    expect(request.method).toBe('DELETE')
    expect(new URL(request.url).pathname).toBe(`/v1/notes/${NOTE_ID}`)
  })

  it.each([
    [403, 'forbidden'],
    [503, 'unreachable'],
  ] as const)('%s は %s にする', async (status, failure) => {
    mockFetch(json(status, { detail: 'error' }))

    await expect(sender().delete(NOTE_ID)).resolves.toEqual({
      ok: false,
      failure,
      ...(status >= 500 && { outcomeUnknown: true }),
    })
  })
})

describe('noteSender の想定外の失敗', () => {
  it('契約にない失敗（400 など）は「内容が不正」として送り直さず、ステータスと付箋の ID を console.error に残す', async () => {
    mockFetch(json(400, { detail: 'bad request' }))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(sender().update(NOTE_ID, '本文')).resolves.toEqual({
      ok: false,
      failure: 'invalid',
    })

    expect(consoleError).toHaveBeenCalledWith(
      '付箋を保存できませんでした',
      expect.objectContaining({ operation: 'update', noteId: NOTE_ID, status: 400 })
    )
  })
})
