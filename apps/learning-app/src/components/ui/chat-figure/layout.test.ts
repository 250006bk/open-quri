import { describe, expect, it } from 'vitest'
import { wrapText } from './layout'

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
