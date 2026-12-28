import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateNoteId } from './noteId'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('generateNoteId', () => {
  it('公開契約が求める UUIDv4 を返す', () => {
    expect(generateNoteId()).toMatch(UUID_V4)
  })

  it('crypto.randomUUID がない（Secure Context でない）環境でも UUIDv4 を返す', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })

    expect(generateNoteId()).toMatch(UUID_V4)
  })
})
