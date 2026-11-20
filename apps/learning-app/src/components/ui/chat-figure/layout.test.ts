import { describe, expect, it } from 'vitest'
import { formatTicks, logTicks, niceTicks, wrapText } from './layout'

describe('wrapText', () => {
  it('幅に収まる文字列は折り返さない', () => {
    expect(wrapText('検索', 100, 12)).toEqual(['検索'])
  })

  it('区切りの文字があれば、その後ろで折り返す', () => {
    expect(wrapText('残差接続、LayerNorm', 80, 12)).toEqual(['残差接続、', 'LayerNorm'])
  })

  it('絵文字のような 2 つの符号でできた文字を、行の境目で割らない', () => {
    const lines = wrapText('学習😀例', 25)
    expect(lines.join('')).toBe('学習😀例')
    expect(
      lines.every(
        (line) =>
          !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(line)
      )
    ).toBe(true)
  })

  it('最後の行に 1 文字だけ残るときは、前の行から 1 文字を送る', () => {
    expect(wrapText('検索システム', 71, 12)).toEqual(['検索シス', 'テム'])
  })
})

describe('niceTicks', () => {
  it('切りのよい間隔で目盛りを返す', () => {
    expect(niceTicks(0, 10)).toEqual([0, 2, 4, 6, 8, 10])
  })

  it.each([
    ['とても狭い範囲', 1 - 2e-16, 1 + 2e-16],
    ['値に比べて狭い範囲', 1e16, 1e16 + 2],
    ['幅が 0', 3, 3],
    ['有限でない値', 0, Infinity],
  ])('%sでも止まり、目盛りは 20 個以下になる', (_, low, high) => {
    expect(niceTicks(low, high).length).toBeLessThanOrEqual(20)
  })
})

describe('logTicks', () => {
  it('10 のべき乗の目盛りを返す', () => {
    expect(logTicks(1, 1000)).toEqual([1, 10, 100, 1000])
  })

  it.each([
    ['0 から始まる', 0, 100],
    ['負の値を含む', -1, 100],
  ])('%s範囲では目盛りを返さない', (_, low, high) => {
    expect(logTicks(low, high)).toEqual([])
  })
})

describe('logTicks の狭い範囲', () => {
  it('範囲に 10 のべき乗が 2 つないときは、範囲の中の切りのよい値を返す', () => {
    const ticks = logTicks(2, 8)
    expect(ticks.length).toBeGreaterThanOrEqual(2)
    expect(ticks.every((tick) => tick >= 2 && tick <= 8)).toBe(true)
  })
})

describe('formatTicks', () => {
  it.each([
    [
      [1.0001, 1.0002, 1.0003],
      ['1.0001', '1.0002', '1.0003'],
    ],
    [
      [0, 0.25, 0.5],
      ['0', '0.25', '0.5'],
    ],
    [
      [10000, 20000],
      ['10,000', '20,000'],
    ],
  ])('%j の目盛りを、隣と見分けられる桁で表示する', (ticks, labels) => {
    expect(formatTicks(ticks)).toEqual(labels)
  })
})
