import { describe, it, expect } from 'vitest'
import { resolveReturnTo } from './returnTo'

describe('resolveReturnTo', () => {
  it('undefined の場合はルートを返す', () => {
    expect(resolveReturnTo(undefined)).toBe('/')
  })

  it('空文字の場合はルートを返す', () => {
    expect(resolveReturnTo('')).toBe('/')
  })

  it('/ で始まるパスをそのまま返す', () => {
    expect(resolveReturnTo('/courses/ml-101')).toBe('/courses/ml-101')
  })

  it('クエリ文字列付きのパスをそのまま返す', () => {
    expect(resolveReturnTo('/courses/ml-101?tab=materials')).toBe('/courses/ml-101?tab=materials')
  })

  it('/ で始まらない値はルートを返す（オープンリダイレクト対策）', () => {
    expect(resolveReturnTo('https://evil.example.com')).toBe('/')
  })

  it('// で始まる値はルートを返す（プロトコル相対 URL 対策）', () => {
    expect(resolveReturnTo('//evil.example.com')).toBe('/')
  })

  it('/\\ で始まる値はルートを返す（バックスラッシュを使った回避策対策）', () => {
    expect(resolveReturnTo('/\\evil.example.com')).toBe('/')
  })
})
