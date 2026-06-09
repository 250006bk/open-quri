import { describe, it, expect } from 'vitest'
import { formatTimeClock, formatTimeDuration } from './format'

describe('formatTimeClock', () => {
  it('0ms → "0:00"', () => {
    expect(formatTimeClock(0)).toBe('0:00')
  })

  it('999ms → "0:00"（切り捨て）', () => {
    expect(formatTimeClock(999)).toBe('0:00')
  })

  it('35000ms → "0:35"', () => {
    expect(formatTimeClock(35000)).toBe('0:35')
  })

  it('60000ms → "1:00"', () => {
    expect(formatTimeClock(60000)).toBe('1:00')
  })

  it('65000ms → "1:05"（ゼロ埋め）', () => {
    expect(formatTimeClock(65000)).toBe('1:05')
  })

  it('3661000ms → "61:01"（時間表示なし）', () => {
    expect(formatTimeClock(3661000)).toBe('61:01')
  })
})

describe('formatTimeDuration', () => {
  it('0ms → "0秒"', () => {
    expect(formatTimeDuration(0)).toBe('0秒')
  })

  it('999ms → "0秒"（切り捨て）', () => {
    expect(formatTimeDuration(999)).toBe('0秒')
  })

  it('1000ms → "1秒"', () => {
    expect(formatTimeDuration(1000)).toBe('1秒')
  })

  it('35000ms → "35秒"', () => {
    expect(formatTimeDuration(35000)).toBe('35秒')
  })

  it('60000ms → "1分0秒"', () => {
    expect(formatTimeDuration(60000)).toBe('1分0秒')
  })

  it('90000ms → "1分30秒"', () => {
    expect(formatTimeDuration(90000)).toBe('1分30秒')
  })
})
