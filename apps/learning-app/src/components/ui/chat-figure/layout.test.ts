import { describe, expect, it } from 'vitest'
import { logTicks, niceTicks, wrapText } from './layout'

describe('wrapText', () => {
  it('幅に収まる文字列は折り返さない', () => {
    expect(wrapText('検索', 100, 12)).toEqual(['検索'])
  })

  it('区切りの文字があれば、その後ろで折り返す', () => {
    expect(wrapText('残差接続、LayerNorm', 80, 12)).toEqual(['残差接続、', 'LayerNorm'])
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
