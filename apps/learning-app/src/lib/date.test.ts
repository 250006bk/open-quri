import { describe, it, expect } from 'vitest'
import { UI_LOCALES } from '@/i18n/dictionaries'
import { formatRevisedAtParts, formatScheduleParts } from './date'

// マスタ外のため辞書を置けない = 辞書の無い言語の代表
const NO_DICTIONARY_LOCALE = 'zz'

// en は AM/PM の前が U+202F になることがあるため、空白の種類に依存せず比較する
const normalizeSpaces = (value: string) => value.replace(/\s/g, ' ')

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
    expect(normalizeSpaces(time)).toBe('10:00 AM')
  })

  it('辞書が無い 言語は英語書式になる', () => {
    const { date, time } = formatScheduleParts(iso, NO_DICTIONARY_LOCALE)
    expect(date).toBe('4/15 (Wed)')
    expect(normalizeSpaces(time)).toBe('10:00 AM')
  })

  it('locale 省略時は ja として扱われる', () => {
    const { date } = formatScheduleParts(iso)
    expect(date).toBe('4/15(水)')
  })

  it('locale=ja では時をゼロ埋めしない', () => {
    const earlyIso = '2026-04-15T03:05:00'
    expect(formatScheduleParts(earlyIso, 'ja').time).toBe('3:05')
  })

  it.each(UI_LOCALES)('locale=%s で教材の最終更新日時と時刻の書式が揃う', (locale) => {
    expect(normalizeSpaces(formatScheduleParts(iso, locale).time)).toBe(
      normalizeSpaces(formatRevisedAtParts(iso, locale).time)
    )
  })
})

describe('formatRevisedAtParts', () => {
  // formatScheduleParts と同じく、TZ なしの ISO 文字列を local time として解釈させ CI と開発端末で揃える
  const iso = '2026-12-06T14:30:00'
  it('locale=ja で日付と時刻を分けて返す', () => {
    expect(formatRevisedAtParts(iso, 'ja')).toEqual({ date: '2026/12/06', time: '14:30' })
  })

  it('locale=en で区切りの「,」を日付の側に付けて返す', () => {
    const { date, time } = formatRevisedAtParts(iso, 'en')

    expect(date).toBe('Dec 6, 2026,')
    expect(normalizeSpaces(time)).toBe('2:30 PM')
  })

  it('辞書が無い言語は英語書式になる', () => {
    const { date, time } = formatRevisedAtParts(iso, NO_DICTIONARY_LOCALE)

    expect(date).toBe('Dec 6, 2026,')
    expect(normalizeSpaces(time)).toBe('2:30 PM')
  })

  it.each(UI_LOCALES)('locale=%s で日付と時刻をつなぐと元の書式になる', (locale) => {
    const { date, time } = formatRevisedAtParts(iso, locale)
    const formatted = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))

    expect(date).not.toBe('')
    expect(time).not.toBe('')
    expect(normalizeSpaces(`${date} ${time}`)).toBe(normalizeSpaces(formatted))
  })
})
