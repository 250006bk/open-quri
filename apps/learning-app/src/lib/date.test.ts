import { describe, it, expect } from 'vitest'
import { formatScheduleParts } from './date'

// マスタ外のため辞書を置けない = 辞書の無い言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

describe('formatScheduleParts', () => {
  // CI (UTC) と開発端末 (JST) で結果を揃えるため、TZ なしの水曜日を local time として解釈させる
  const iso = '2026-04-15T10:00:00'

  it('locale=ja で日本語曜日 + 括弧形式', () => {
    const { date, time } = formatScheduleParts(iso, 'ja')
    expect(date).toBe('4/15(水)')
    expect(time).toBe('10:00')
  })

  it('locale=en で英語短縮曜日が括弧内に入る形式', () => {
    const { date, time } = formatScheduleParts(iso, 'en')
    expect(date).toBe('4/15 (Wed)')
    expect(time).toBe('10:00')
  })

  it('辞書が無い 言語は英語書式になる', () => {
    const { date, time } = formatScheduleParts(iso, NO_DICTIONARY_LOCALE)
    expect(date).toBe('4/15 (Wed)')
    expect(time).toBe('10:00')
  })

  it('locale 省略時は ja として扱われる', () => {
    const { date } = formatScheduleParts(iso)
    expect(date).toBe('4/15(水)')
  })

  it('時刻は zero-pad される', () => {
    const earlyIso = '2026-04-15T03:05:00'
    expect(formatScheduleParts(earlyIso, 'ja').time).toBe('03:05')
  })
})
