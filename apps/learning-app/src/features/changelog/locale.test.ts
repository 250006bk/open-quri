import { describe, expect, it } from 'vitest'
import { toChangelogLocale } from './locale'

describe('toChangelogLocale', () => {
  it('UI 言語が ja なら更新履歴も ja で表示する', () => {
    expect(toChangelogLocale('ja')).toBe('ja')
  })

  it('UI 言語が en なら更新履歴も en で表示する', () => {
    expect(toChangelogLocale('en')).toBe('en')
  })

  it('UI 言語が ja / en 以外なら更新履歴は en で表示する', () => {
    expect(toChangelogLocale('ko')).toBe('en')
  })
})
