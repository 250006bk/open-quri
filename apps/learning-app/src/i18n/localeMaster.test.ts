import { describe, it, expect } from 'vitest'
import locales from '@quri/contracts/locales'

/**
 * 言語マスタ (packages/contracts/locales/locales.json) の形式検証。
 * contracts 変更時に frontend-ci でマスタの不正（形式・code の重複・ja / en の欠落）を検知する。
 */
describe('言語マスタ locales.json', () => {
  it.each(locales)('$code のエントリが形式どおりである', (entry) => {
    expect(entry).toEqual({
      // ISO 639-1 の小文字 2 文字
      code: expect.stringMatching(/^[a-z]{2}$/),
      // 空白だけのラベルも不可
      global_label: expect.stringMatching(/\S/),
      local_label: expect.stringMatching(/\S/),
      published: expect.any(Boolean),
    })
  })

  it('code は重複しない', () => {
    const codes = locales.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('ja と en は published=true で存在する', () => {
    for (const code of ['ja', 'en']) {
      const entry = locales.find((e) => e.code === code)
      expect(entry?.published).toBe(true)
    }
  })
})
