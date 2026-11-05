import { describe, expect, it, vi } from 'vitest'
import { readLimitedResponse, ResponseTooLargeError } from './readLimitedResponse'

describe('readLimitedResponse', () => {
  it('Content-Length が上限を超えると本文を読む前に中断する', async () => {
    const response = new Response(new Uint8Array([1, 2]), {
      headers: { 'Content-Length': '4' },
    })
    await expect(
      readLimitedResponse(response, 3, new AbortController().signal)
    ).rejects.toBeInstanceOf(ResponseTooLargeError)
    expect(response.body?.locked).toBe(false)
  })

  it('Content-Length がなくてもストリームの累計が上限を超えた時点で止める', async () => {
    const cancel = vi.fn()
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]))
        controller.enqueue(new Uint8Array([3, 4]))
      },
      cancel,
    })
    await expect(
      readLimitedResponse(new Response(body), 3, new AbortController().signal)
    ).rejects.toBeInstanceOf(ResponseTooLargeError)
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('上限ちょうどのデータはバイト列を保って返す', async () => {
    const response = new Response(new Uint8Array([1, 2, 3]))
    await expect(readLimitedResponse(response, 3, new AbortController().signal)).resolves.toEqual(
      new Uint8Array([1, 2, 3])
    )
  })
})
