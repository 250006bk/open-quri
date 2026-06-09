import { describe, it, expect } from 'vitest'
import { stableCacheKey } from './stableCacheKey'

describe('stableCacheKey', () => {
  it('pre-signed URL からクエリパラメータを除去する', () => {
    const url =
      'https://bucket.s3.amazonaws.com/materials/file.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=3600'
    expect(stableCacheKey(url)).toBe('https://bucket.s3.amazonaws.com/materials/file.pdf')
  })

  it('クエリパラメータのない URL はそのまま返す', () => {
    const url = 'https://example.com/file.pdf'
    expect(stableCacheKey(url)).toBe('https://example.com/file.pdf')
  })

  it('hash 付き URL から hash とクエリパラメータを除去する', () => {
    const url = 'https://example.com/file.pdf?token=abc#page=1'
    expect(stableCacheKey(url)).toBe('https://example.com/file.pdf')
  })

  it('相対パスは new URL が失敗しそのまま返す', () => {
    expect(stableCacheKey('/foo/bar.pdf')).toBe('/foo/bar.pdf')
  })

  it('空文字はそのまま返す', () => {
    expect(stableCacheKey('')).toBe('')
  })
})
