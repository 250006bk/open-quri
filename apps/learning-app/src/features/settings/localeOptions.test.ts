import { describe, it, expect } from 'vitest'

import { buildLocaleOptions } from './localeOptions'

describe('buildLocaleOptions', () => {
  it('available-locales が空でも ja / en の 2 つを返す', () => {
    expect(buildLocaleOptions([], 'ja')).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
    ])
  })

  it('fr を含むときは言語マスタ順 (ja / en / fr) で local_label を表示する', () => {
    expect(buildLocaleOptions(['fr', 'en'], 'ja')).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
      { code: 'fr', label: 'Français' },
    ])
  })

  it('候補外の保存済み言語も現在値として含める', () => {
    expect(buildLocaleOptions(['en', 'ja'], 'es').map((o) => o.code)).toEqual(['ja', 'en', 'es'])
  })

  it('重複するコードは 1 つにまとめる', () => {
    expect(buildLocaleOptions(['ja', 'fr', 'fr'], 'fr').map((o) => o.code)).toEqual([
      'ja',
      'en',
      'fr',
    ])
  })

  it('マスタに無いコードはコードをそのまま表示し、マスタ順の後ろにコード昇順で並べる', () => {
    expect(buildLocaleOptions(['zz', 'fr', 'aa'], 'ja')).toEqual([
      { code: 'ja', label: '日本語' },
      { code: 'en', label: 'English' },
      { code: 'fr', label: 'Français' },
      { code: 'aa', label: 'aa' },
      { code: 'zz', label: 'zz' },
    ])
  })
})
