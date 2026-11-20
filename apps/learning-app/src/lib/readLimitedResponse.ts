export class ResponseTooLargeError extends Error {}

/** Content-Length がなくても読み込み中に上限を守る。 */
export async function readLimitedResponse(
  response: Response,
  maxBytes: number,
  signal: AbortSignal
): Promise<Uint8Array> {
  const contentLength = Number(response.headers.get('Content-Length'))
  if (contentLength > maxBytes) {
    await response.body?.cancel().catch(() => undefined)
    throw new ResponseTooLargeError('上限を超えました')
  }

  const reader = response.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  try {
    // 受信ごとに累計を判定してから次を読む。並列に読むと容量超過時に余分な受信が進む。
    while (true) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new ResponseTooLargeError('上限を超えました')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const data = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.byteLength
  }
  return data
}
