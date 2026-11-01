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
      direction: expect.stringMatching(/^(ltr|rtl)$/),
      has_ui_dictionary: expect.any(Boolean),
    })
  })

  it('code は重複しない', () => {
    const codes = locales.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it.each(['ja', 'en'])('%s が存在し、辞書がある', (code) => {
    expect(locales.find((e) => e.code === code)).toMatchObject({ has_ui_dictionary: true })
  })

  it('ar だけが rtl で、他の言語は ltr', () => {
    for (const entry of locales) {
      expect(entry.direction).toBe(entry.code === 'ar' ? 'rtl' : 'ltr')
    }
  })
})
