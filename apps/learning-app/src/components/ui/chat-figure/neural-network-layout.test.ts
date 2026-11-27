import { describe, expect, it } from 'vitest'
import { listConnections, sharesWeights } from './neural-network-layout'

const count = (panel: Parameters<typeof listConnections>[0]) => listConnections(panel).length

describe('listConnections', () => {
  it('全結合は、隣の層のすべての組をつなぐ', () => {
    const pairs = listConnections({ neurons: [3, 4, 2], connect: 'full' }).map(
      ({ layer, from, to }) => `${layer}:${from}-${to}`
    )
    const expected = [
      [0, 3, 4],
      [1, 4, 2],
    ].flatMap(([layer, from, to]) =>
      Array.from({ length: from * to }, (_, k) => `${layer}:${Math.floor(k / to)}-${k % to}`)
    )
    expect(pairs.sort()).toEqual(expected.sort())
  })

  it('入力と出力が同じ数の局所接続は、端を埋める畳み込みとして幅の分だけつなぐ', () => {
    // 6 個の出力が 3 本ずつ。両端の 2 個は外側がないので 2 本ずつ
    expect(count({ neurons: [6, 6], connect: 'local', kernel: 3 })).toBe(16)
  })

  it('出力が「入力 − 幅 + 1」の局所接続は、端を埋めない畳み込みとして幅の分だけつなぐ', () => {
    expect(count({ neurons: [6, 4], connect: 'local', kernel: 3 })).toBe(12)
  })

  it.each([
    [
      [5, 2],
      3,
      [
        [0, 1, 2],
        [2, 3, 4],
      ],
    ],
    [
      [5, 3],
      2,
      [
        [0, 1],
        [2, 3],
        [3, 4],
      ],
    ],
  ])(
    '数が合わない局所接続 %j は、出力ごとに位置の近い入力を幅 %i の数だけつなぐ',
    (neurons, kernel, expected) => {
      const connections = listConnections({ neurons, connect: 'local', kernel })
      const inputs = expected.map((_, to) =>
        connections.filter((c) => c.to === to).map((c) => c.from)
      )
      expect(inputs).toEqual(expected)
    }
  )

  it('止めたニューロンにつながる線は引かない', () => {
    expect(count({ neurons: [3, 3], connect: 'full', dropped: [[0, 1]] })).toBe(6)
  })

  describe('sharesWeights', () => {
    it('畳み込みとして位置が決まる局所接続は、共有する重みを色で見分ける', () => {
      expect(sharesWeights({ neurons: [6, 4], connect: 'local', kernel: 3, shared: true })).toBe(
        true
      )
    })

    it('数が合わず重みの位置が決まらない層があるときは、色で見分けない', () => {
      // 位置が決まらないと、違う重みの線まで同じ色になり、図が誤りになる
      expect(sharesWeights({ neurons: [5, 2], connect: 'local', kernel: 3, shared: true })).toBe(
        false
      )
    })
  })
})
