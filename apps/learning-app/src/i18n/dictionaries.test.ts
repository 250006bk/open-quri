import { describe, it, expect } from 'vitest'
import locales from '@quri/contracts/locales'

import { buildDictionaries, dictionaries, hasUiDictionary, UI_LOCALES } from './dictionaries'

const jaDict = dictionaries.get('ja') ?? {}
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

/**
 * 実際の辞書ファイル (locales/*.json) と言語マスタの整合を CI で検証する。
 * 辞書の追加は「locales/<code>.json を置く」＋「マスタで has_ui_dictionary を true にする」の 2 つだけ。
 */
describe('辞書ファイルと言語マスタの整合', () => {
  it('辞書ファイルの言語はすべて言語マスタに存在する', () => {
    const masterCodes = locales.map((e) => e.code)
    for (const code of dictionaries.keys()) {
      expect(masterCodes, `${code}.json の言語がマスタ locales.json にありません`).toContain(code)
    }
  })

  it.each(locales)('$code は has_ui_dictionary と辞書ファイルの有無が一致する', (entry) => {
    expect(
      hasUiDictionary(entry.code),
      entry.has_ui_dictionary
        ? `${entry.code}: has_ui_dictionary=true だが src/i18n/locales/${entry.code}.json が無い。辞書を追加するかマスタを false にする`
        : `${entry.code}: src/i18n/locales/${entry.code}.json があるが has_ui_dictionary=false。マスタを true にする`
    ).toBe(entry.has_ui_dictionary)
  })

  it('UI_LOCALES は言語マスタ順で辞書のある言語だけを持つ', () => {
    expect(UI_LOCALES).toEqual(locales.filter((e) => e.has_ui_dictionary).map((e) => e.code))
  })
})

describe('辞書の中身', () => {
  it('en は ja とまったく同じキー集合を持つ', () => {
    const en = dictionaries.get('en') ?? {}
    expect(Object.keys(en).sort()).toEqual(Object.keys(jaDict).sort())
  })

  it.each([...dictionaries.keys()])('%s は ja に無いキーを持たない', (code) => {
    const extra = Object.keys(dictionaries.get(code) ?? {}).filter((k) => !(k in jaDict))
    expect(extra).toEqual([])
  })

  it.each([...dictionaries.keys()])('%s の {name} プレースホルダは ja と一致する', (code) => {
    const mismatched = Object.entries(dictionaries.get(code) ?? {}).filter(
      ([key, value]) =>
        JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(jaDict[key] ?? ''))
    )
    expect(mismatched.map(([key]) => key)).toEqual([])
  })

  it.each([...dictionaries.keys()])('%s の値はすべて空でない文字列である', (code) => {
    const empty = Object.entries(dictionaries.get(code) ?? {}).filter(([, v]) => v.trim() === '')
    expect(empty.map(([key]) => key)).toEqual([])
  })
})

// 現状は RTL (右から左) レイアウト未対応のため、辞書は左から右の言語に限る。
function textDirection(code: string): string | undefined {
  const locale = new Intl.Locale(code)
  return (locale.getTextInfo?.() ?? locale.textInfo)?.direction
}

describe('辞書言語の文字方向', () => {
  const supported = textDirection('ar') !== undefined

  // ランタイムに Intl.Locale の文字方向 API が無い場合のみ skip
  it.skipIf(!supported)('ar が rtl と判定される (ガードがこのランタイムで機能する)', () => {
    expect(textDirection('ar')).toBe('rtl')
  })

  it.skipIf(!supported).each([...dictionaries.keys()])(
    '%s は左から右の言語である (RTL は未対応)',
    (code) => {
      expect(textDirection(code)).toBe('ltr')
    }
  )
})

describe('buildDictionaries (偽の辞書で挙動を検証)', () => {
  const fake = buildDictionaries({
    './locales/ja.json': { home_greeting: '日本語の挨拶', changelog_title: '日本語のみ' },
    './locales/en.json': { home_greeting: 'English greeting', changelog_title: 'only en' },
    './locales/fr.json': { home_greeting: 'Salutation française' },
  })

  it('辞書がある言語はそのまま、無い言語は en に倒す', () => {
    expect(fake.toUiLocale('fr')).toBe('fr')
    expect(fake.toUiLocale('de')).toBe('en')
  })

  it('一部のキーだけの辞書は、持っているキーはその言語、無いキーは en で解決する', () => {
    expect(fake.resolveMessage('fr', 'home_greeting')).toBe('Salutation française')
    expect(fake.resolveMessage('fr', 'changelog_title')).toBe('only en')
  })

  it('UI_LOCALES 相当はマスタ順に並び、辞書のある言語だけを含む', () => {
    expect(fake.uiLocales).toEqual(['ja', 'en', 'fr'])
  })

  it('文字列以外を含む辞書は拒否する', () => {
    expect(() => buildDictionaries({ './locales/ja.json': { a: 1 } })).toThrow()
  })
})
