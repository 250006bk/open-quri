import { describe, expect, it } from 'vitest'
import { boxesOverlap, boxHitsSegment } from './label-placement'

describe('boxHitsSegment', () => {
  const box = { x: 10, y: 10, w: 20, h: 10 }

  it('箱を横切る線分は重なる', () => {
    expect(boxHitsSegment(box, [0, 15, 40, 15])).toBe(true)
  })

  it('箱から離れた線分は重ならない', () => {
    expect(boxHitsSegment(box, [0, 40, 40, 40])).toBe(false)
  })
})

describe('boxesOverlap', () => {
  it('一部でも重なる箱どうしは重なる', () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true)
  })

  it('接していない箱どうしは重ならない', () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 })).toBe(false)
  })
})
