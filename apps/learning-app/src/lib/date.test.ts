import { describe, it, expect } from 'vitest'
import { formatRevisedAt, formatScheduleParts } from './date'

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

describe('formatRevisedAt', () => {
  // formatScheduleParts と同じく、TZ なしの ISO 文字列を local time として解釈させ CI と開発端末で揃える
  const iso = '2026-12-06T14:30:00'
  // en は AM/PM の前が U+202F になることがあるため、空白の種類に依存せず比較する
  const normalizeSpaces = (value: string) => value.replace(/\s/g, ' ')

  it('locale=ja で日付と時刻を分まで表示する', () => {
    expect(formatRevisedAt(iso, 'ja')).toBe('2026/12/06 14:30')
  })

  it('locale=en で英語書式の日付と時刻を表示する', () => {
    expect(normalizeSpaces(formatRevisedAt(iso, 'en'))).toBe('Dec 6, 2026, 2:30 PM')
  })

  it('辞書が無い言語は英語書式になる', () => {
    expect(normalizeSpaces(formatRevisedAt(iso, NO_DICTIONARY_LOCALE))).toBe('Dec 6, 2026, 2:30 PM')
  })
})
