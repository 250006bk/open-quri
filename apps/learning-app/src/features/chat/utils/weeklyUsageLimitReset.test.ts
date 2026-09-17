import { describe, it, expect } from 'vitest'
import {
  nextWeeklyUsageLimitResetAt,
  formatWeeklyUsageLimitResetTime,
} from './weeklyUsageLimitReset'

describe('nextWeeklyUsageLimitResetAt', () => {
  it('週の途中(火曜)なら同週内の次の月曜00:00 UTCを返す', () => {
    const now = new Date('2026-09-15T10:30:00Z') // 火曜
    expect(nextWeeklyUsageLimitResetAt(now)).toEqual(new Date('2026-09-21T00:00:00Z'))
  })

  it('日曜終盤でも次の月曜00:00 UTCを返す', () => {
    const now = new Date('2026-09-20T23:59:59Z') // 日曜
    expect(nextWeeklyUsageLimitResetAt(now)).toEqual(new Date('2026-09-21T00:00:00Z'))
  })

  it('月曜00:00 UTCちょうど(週の境界直後)は7日後の次の月曜を返す', () => {
    // 境界直後は新しい週が始まっており、リセット判定はその週の消費に対するもののため
    // 同時刻ではなく次の境界(7日後)を指す
    const now = new Date('2026-09-21T00:00:00Z') // 月曜 00:00
    expect(nextWeeklyUsageLimitResetAt(now)).toEqual(new Date('2026-09-28T00:00:00Z'))
  })

  it('月曜日中なら同週の次の月曜(7日後)を返す', () => {
    const now = new Date('2026-09-21T12:00:00Z') // 月曜 12:00
    expect(nextWeeklyUsageLimitResetAt(now)).toEqual(new Date('2026-09-28T00:00:00Z'))
  })
})

describe('formatWeeklyUsageLimitResetTime', () => {
  const resetAt = new Date('2026-09-21T00:00:00Z')

  it('ja localeでは日本語の月日時分表記になる', () => {
    const label = formatWeeklyUsageLimitResetTime(resetAt, 'ja')
    expect(label).toContain('9')
    expect(label).toContain('21')
  })

  it('en localeでは英語の月日時分表記になる', () => {
    const label = formatWeeklyUsageLimitResetTime(resetAt, 'en')
    expect(label).toContain('September')
    expect(label).toContain('21')
  })

  it('金額や残量を含まない', () => {
    const label = formatWeeklyUsageLimitResetTime(resetAt, 'ja')
    expect(label).not.toMatch(/[$¥]|USD|円/)
  })
})
