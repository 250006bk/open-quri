import locales from '@quri/contracts/locales'
import { describe, it, expect } from 'vitest'

import { UI_LOCALES } from '@/i18n/dictionaries'

import { buildLocaleOptions } from './localeOptions'

// 実マスタ・実辞書に依存しないよう、テスト内で定義した偽データを注入する。
const master = [
  { code: 'ja', global_label: 'Japanese', local_label: '日本語', has_ui_dictionary: true },
  { code: 'en', global_label: 'English', local_label: 'English', has_ui_dictionary: true },
  { code: 'fr', global_label: 'French', local_label: 'Français', has_ui_dictionary: false },
  { code: 'es', global_label: 'Spanish', local_label: 'Español', has_ui_dictionary: false },
]
const uiLocales = ['ja', 'en']
const source = { master, uiLocales }

// マスタ外のコード = 辞書を置けない言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

describe('buildLocaleOptions', () => {
  it('available-locales が空でも辞書のある言語 (uiLocales) をマスタ順で返す', () => {
    expect(buildLocaleOptions([], 'ja', source)).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
    ])
  })

  it('available-locales の言語をマスタ順に並べ local_label を表示する', () => {
    expect(buildLocaleOptions(['es', 'fr', 'en'], 'ja', source)).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
      { code: 'fr', label: 'Français' },
      { code: 'es', label: 'Español' },
    ])
  })

  it('候補外の保存済み言語も現在値として含める', () => {
    expect(
      buildLocaleOptions(['en', 'ja'], NO_DICTIONARY_LOCALE, source).map((o) => o.code)
    ).toEqual(['ja', 'en', NO_DICTIONARY_LOCALE])
  })

  it('重複するコードは 1 つにまとめる', () => {
    expect(buildLocaleOptions(['ja', 'fr', 'fr'], 'fr', source).map((o) => o.code)).toEqual([
      'ja',
      'en',
      'fr',
    ])
  })

  it('マスタに無いコードはコードをそのまま表示し、マスタ順の後ろにコード昇順で並べる', () => {
    expect(buildLocaleOptions(['zz', 'fr', 'aa'], 'ja', source)).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
      { code: 'fr', label: 'Français' },
      { code: 'aa', label: 'aa' },
      { code: 'zz', label: 'zz' },
    ])
  })

  it('注入しない場合は実際の辞書一覧と言語マスタの local_label を使う', () => {
    const options = buildLocaleOptions([], 'ja')
    expect(options.map((o) => o.code)).toEqual(expect.arrayContaining([...UI_LOCALES]))
    expect(options).toHaveLength(UI_LOCALES.length)
    for (const option of options) {
      expect(option.label).toBe(locales.find((entry) => entry.code === option.code)?.local_label)
    }
  })
})
