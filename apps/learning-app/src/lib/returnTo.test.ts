import { describe, it, expect } from 'vitest'
import { resolveReturnTo } from './returnTo'

describe('resolveReturnTo', () => {
  it.each([
    ['/ で始まるパス', '/courses/ml-101'],
    ['クエリ文字列付きのパス', '/courses/ml-101?tab=materials'],
  ])('%s はそのまま返す', (_name, path) => {
    expect(resolveReturnTo(path)).toBe(path)
  })

  it.each([
    ['undefined', undefined],
    ['空文字', ''],
    ['/ で始まらない値（オープンリダイレクト対策）', 'https://evil.example.com'],
    ['// で始まる値（プロトコル相対 URL 対策）', '//evil.example.com'],
    ['/\\ で始まる値（バックスラッシュを使った回避策対策）', '/\\evil.example.com'],
    ['比べるのに使う基準のホストを // で名指しした値', '//a.invalid/profile'],
    ['比べるのに使う基準のホストを /\\ で名指しした値', '/\\b.invalid/profile'],
  ])('%s はルートを返す', (_name, value) => {
    expect(resolveReturnTo(value)).toBe('/')
  })
})
