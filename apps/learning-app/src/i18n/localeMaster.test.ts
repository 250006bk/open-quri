import { describe, it, expect } from 'vitest'
import locales from '@quri/contracts/locales'

/**
 * 言語マスタ (packages/contracts/locales/locales.json) の形式検証。
 * contracts 変更時に frontend-ci でマスタの不正（コード形式・重複・空ラベル）を検知する。
 */
describe('言語マスタ locales.json', () => {
  it('code は ISO 639-1 小文字 2 文字である', () => {
    for (const entry of locales) {
      expect(entry.code).toMatch(/^[a-z]{2}$/)
    }
  })

  it('code は重複しない', () => {
    const codes = locales.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('global_label と local_label は空でない文字列である', () => {
    for (const entry of locales) {
      expect(typeof entry.global_label).toBe('string')
      expect(entry.global_label.trim()).not.toBe('')
      expect(typeof entry.local_label).toBe('string')
      expect(entry.local_label.trim()).not.toBe('')
    }
  })

  it('published は boolean である', () => {
    for (const entry of locales) {
      expect(typeof entry.published).toBe('boolean')
    }
  })

  it('ja と en は published=true で存在する', () => {
    for (const code of ['ja', 'en']) {
      const entry = locales.find((e) => e.code === code)
      expect(entry?.published).toBe(true)
    }
  })
})
